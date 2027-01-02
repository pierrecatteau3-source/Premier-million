import type { Me } from "@shared/api";
import { todayIso } from "@/domain/dates";
import { WORLD_FUND } from "@/domain/detail";
import type { Facts, Market } from "@/domain/types";
import { api, ServerError } from "./api";
import { deriveKey } from "./key";
import { fetchRecent, isPriced, merge, refresh } from "./prices";
import { publicProgress, settle, welcomeBack, type View } from "./progress";
import { Store, useStore } from "./store";
import { emptyFacts, emptyMarket, emptyMeta, Vault, type Meta } from "./vault";

export interface AppState {
  phase: "starting" | "signedOut" | "ready";
  me: Me | null;
  offline: boolean;
  facts: Facts;
  market: Market;
  meta: Meta;
  view: View;
  /** Les cours et les courbes sont tous arrivés */
  priced: boolean;
  loadingPrices: boolean;
  loadingRecent: boolean;
}

/** Le dernier compte ouvert ici : l'appli démarre sans attendre le réseau. */
const LAST = "premier-million:compte";
const readLast = (): Me | null => {
  try {
    return JSON.parse(localStorage.getItem(LAST) ?? "null") as Me | null;
  } catch {
    return null;
  }
};

type Won = (achievements: string[], quests: string[]) => void;

const PRICE_EVERY = 5 * 60_000;

/** De quoi demander le cours du fonds monde comme celui d'un placement. */
const SEED = { id: WORLD_FUND.id, assetId: WORLD_FUND.id, type: "buy" as const, quantity: 1, amount: 1, fees: 0 };

class App extends Store<AppState> {
  private vault: Vault | null = null;
  private saving: Promise<unknown> = Promise.resolve();
  private hopeless = new Set<string>();
  private refreshing = false;
  private again = false;
  private sendTimer: ReturnType<typeof setTimeout> | undefined;
  private wonListeners = new Set<Won>();

  constructor() {
    const [facts, market, meta] = [emptyFacts(), emptyMarket(), emptyMeta()];
    super({ phase: "starting", me: null, offline: false, facts, market, meta, view: settle(facts, market, meta, todayIso(), true).view, priced: true, loadingPrices: false, loadingRecent: false });
  }

  onWon(listener: Won): () => void {
    this.wonListeners.add(listener);
    return () => this.wonListeners.delete(listener);
  }

  /* ── Démarrage et compte ── */
  async start(): Promise<void> {
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") this.wake(); });
    window.addEventListener("online", () => this.wake());
    setInterval(() => { if (document.visibilityState === "visible") this.wake(); }, PRICE_EVERY);
    this.listen();
    const last = readLast();
    if (last) await this.open(last);
    await this.checkSession(!last);
  }

  private async checkSession(first: boolean): Promise<void> {
    try {
      const me = await api.me();
      if (first || me.id !== this.state.me?.id) await this.open(me);
      else this.greet(me);
    } catch (e) {
      const status = e instanceof ServerError ? e.status : 0;
      if (status === 401) this.close();
      else if (first) this.set({ phase: "signedOut", offline: status === 0 });
      else this.set({ offline: true });
    }
  }

  /** De retour sur l'appli : nouveau jour peut-être, nouveaux cours sûrement. */
  private wake(): void {
    if (this.state.phase !== "ready") return;
    if (this.state.view.ledger.today !== todayIso()) this.recompute();
    void this.updatePrices();
    if (this.state.offline) void this.checkSession(false);
  }

  private async open(me: Me): Promise<void> {
    if (this.vault?.userId !== me.id) {
      await this.saving;
      this.vault?.close();
      this.vault = new Vault(me.id);
      this.hopeless.clear();
      await this.reload();
    }
    this.greet(me);
    void navigator.storage?.persist?.();
    void this.updatePrices();
  }

  private async reload(): Promise<void> {
    const vault = this.vault!;
    const { facts, market, meta } = await vault.load();
    if (this.vault !== vault) return;
    this.saved = facts;
    this.savedMeta = meta;
    this.state = { ...this.state, facts, market, meta };
  }

  /** Une autre fenêtre de l'appli vient d'enregistrer : on relit le coffre au lieu d'écraser son travail. */
  private readonly channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("premier-million");
  private listen(): void {
    this.channel?.addEventListener("message", (e: MessageEvent<string>) => {
      if (this.state.phase === "ready" && e.data === this.vault?.userId) void this.saving.then(() => this.reload()).then(() => this.recompute());
    });
  }

  private greet(me: Me): void {
    localStorage.setItem(LAST, JSON.stringify(me));
    const back = welcomeBack(this.state.facts, this.state.meta, me.progress, todayIso());
    this.apply(back.facts, back.meta, { phase: "ready", me, offline: false }, true);
  }

  private close(): void {
    localStorage.removeItem(LAST);
    clearTimeout(this.sendTimer);
    const vault = this.vault;
    this.vault = null;
    this.saved = this.savedMeta = this.compared = null;
    void this.saving.then(() => vault?.close());
    const [facts, market, meta] = [emptyFacts(), emptyMarket(), emptyMeta()];
    this.set({ phase: "signedOut", me: null, facts, market, meta, view: settle(facts, market, meta, todayIso(), true).view, priced: true });
  }

  async login(pseudo: string, password: string): Promise<void> {
    await this.open(await api.login(pseudo, await deriveKey(pseudo, password)));
  }
  async signup(pseudo: string, password: string, code: string): Promise<void> {
    await this.open(await api.signup(pseudo, await deriveKey(pseudo, password), code));
  }
  async reset(pseudo: string, password: string, code: string): Promise<void> {
    await this.open(await api.reset(pseudo, await deriveKey(pseudo, password), code));
  }
  async logout(): Promise<void> {
    await this.sendProgress();
    await api.logout();
    this.close();
  }
  async changePassword(old: string, next: string): Promise<void> {
    const pseudo = this.state.me!.pseudo;
    const [key, newKey] = await Promise.all([deriveKey(pseudo, old), deriveKey(pseudo, next)]);
    await api.changePassword(key, newKey);
  }
  /** Efface le compte du serveur, puis tout ce que cet appareil savait. */
  async deleteAccount(password: string): Promise<void> {
    await api.deleteAccount(await deriveKey(this.state.me!.pseudo, password));
    clearTimeout(this.sendTimer);
    await this.saving;
    await this.vault?.delete();
    this.vault = null;
    this.close();
  }

  /* ── Le portefeuille ── */
  /** Seul chemin pour changer quelque chose : on enregistre, on recalcule, on fête ce qui vient d'être gagné. */
  commit(change: (facts: Facts) => Facts): void {
    this.apply(change(this.state.facts), this.state.meta);
    void this.updatePrices();
  }

  setMeta(patch: Partial<Meta>): void {
    this.apply(this.state.facts, { ...this.state.meta, ...patch });
  }

  private recompute(): void {
    this.apply(this.state.facts, this.state.meta);
  }

  private apply(facts: Facts, meta: Meta, patch: Partial<AppState> = {}, quiet = false): void {
    const priced = isPriced(facts, this.state.market, this.hopeless);
    const before = this.saved ?? this.state.facts;
    const next = settle(facts, this.state.market, meta, todayIso(), priced, before);
    /* `quiet` : ce que le serveur vient de rendre n'est pas une nouveauté, le reste oui */
    this.set({ ...patch, facts: next.facts, meta: next.meta, view: next.view, priced });
    this.persist(before, next.facts, next.meta);
    const fresh = next.won.length + next.quests.length > 0;
    if (fresh) for (const listener of this.wonListeners) listener(next.won, next.quests);
    if (!quiet || fresh) this.planSend();
  }

  /** Ce qui est écrit dans le coffre, ou en train de l'être. */
  private saved: Facts | null = null;
  private savedMeta: Meta | null = null;
  private persist(before: Facts, facts: Facts, meta: Meta): void {
    const vault = this.vault;
    if (!vault) return;
    if (before !== facts) this.saving = this.saving.then(() => vault.save(before, facts)).then(() => this.channel?.postMessage(vault.userId)).catch(this.saveFailed);
    if (this.savedMeta !== meta) this.saving = this.saving.then(() => vault.saveMeta(meta)).catch(this.saveFailed);
    this.saved = facts;
    this.savedMeta = meta;
  }
  onSaveFailed: () => void = () => {};
  private saveFailed = (): void => this.onSaveFailed();

  /** Attend que tout soit écrit sur l'appareil. */
  settled(): Promise<unknown> {
    return this.saving;
  }

  /* ── Les cours ── */
  async updatePrices(): Promise<void> {
    if (this.refreshing) {
      this.again = true;
      return;
    }
    const vault = this.vault;
    if (!vault) return;
    this.refreshing = true;
    this.set({ loadingPrices: !this.state.priced });
    try {
      do {
        this.again = false;
        const { assets, movements } = this.state.facts;
        const wanted = this.compared ? { assets: [...assets, WORLD_FUND], movements: [...movements, { ...SEED, date: this.compared }] } : { assets, movements };
        const r = await refresh(wanted, this.state.market, api);
        if (this.vault !== vault) return;
        for (const s of r.series) this.hopeless.delete(s.instrument);
        for (const i of r.missing) this.hopeless.add(i);
        if (r.series.length || r.quotes.length || r.rates.length) {
          this.state = { ...this.state, market: merge(this.state.market, r) };
          this.saving = this.saving.then(() => Promise.all([vault.series.bulkPut(r.series), vault.quotes.bulkPut(r.quotes), vault.rates.bulkPut(r.rates)])).catch(this.saveFailed);
        }
        this.recompute();
      } while (this.again);
    } finally {
      this.refreshing = false;
      this.set({ loadingPrices: false });
      if (this.vault && this.vault !== vault) void this.updatePrices();
    }
  }

  /** Depuis quand on se compare au fonds monde. Son cours n'est demandé que si la question est posée. */
  private compared: string | null = null;
  async compareSince(date: string): Promise<void> {
    if (!this.compared || date < this.compared) this.compared = date;
    await this.updatePrices();
  }

  private asking = new Set<string>();
  /** Les cours au quart d'heure de ces placements, pour les courbes d'un jour et d'une semaine. */
  async updateRecent(instruments: string[]): Promise<void> {
    const vault = this.vault;
    const wanted = instruments.filter((i) => !this.asking.has(i));
    if (!vault || !wanted.length) return;
    for (const i of wanted) this.asking.add(i);
    const first = wanted.some((i) => !this.state.market.recent.has(i));
    if (first) this.set({ loadingRecent: true });
    const found = await fetchRecent(wanted, this.state.market, api);
    for (const i of wanted) this.asking.delete(i);
    if (this.vault === vault && found.length) {
      const { market } = this.state;
      this.state = { ...this.state, market: { ...market, recent: new Map([...market.recent, ...found.map((r) => [r.instrument, r] as const)]) } };
      this.recompute();
    }
    if (!this.asking.size && this.state.loadingRecent) this.set({ loadingRecent: false });
  }

  /* ── L'avancée partagée ── */
  private planSend(): void {
    clearTimeout(this.sendTimer);
    this.sendTimer = setTimeout(() => void this.sendProgress(), 4_000);
  }

  private async sendProgress(): Promise<void> {
    clearTimeout(this.sendTimer);
    const { me, facts, view, meta } = this.state;
    if (!me || !this.vault) return;
    const progress = publicProgress(facts, view);
    const sent = `${me.id}:${JSON.stringify(progress)}`;
    if (sent === meta.sent) return;
    try {
      await api.saveProgress(progress);
      if (this.state.me?.id === me.id) this.setMeta({ sent });
    } catch {
      /* Pas grave : on renverra au prochain changement ou au prochain démarrage */
    }
  }
}

export const app = new App();
export const useApp = (): AppState => useStore(app);

export const newId = (): string => crypto.randomUUID();

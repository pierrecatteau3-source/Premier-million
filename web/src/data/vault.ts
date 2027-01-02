import type { IsoDate } from "@shared/api";
import Dexie, { type Table } from "dexie";
import { todayIso } from "@/domain/dates";
import { DEFAULT_TARGETS, emptyProgress, type Asset, type Decision, type Estimate, type Facts, type Market, type Movement, type Profile, type Progress, type Quote, type Rates, type Series } from "@/domain/types";

export const defaultProfile = (today = todayIso()): Profile => ({ goal: 1_000_000, monthlySaving: 0, savingDay: 0, birthYear: 0, emergencyFund: 0, monthlyExpenses: 0, targets: DEFAULT_TARGETS, targetsChosen: false, createdAt: today });
export const emptyFacts = (): Facts => ({ assets: [], movements: [], estimates: [], decisions: [], profile: defaultProfile(), progress: emptyProgress() });
export const emptyMarket = (): Market => ({ series: new Map(), quotes: new Map(), rates: new Map(), recent: new Map() });

/** Petits réglages qui ne font pas partie du patrimoine. */
export interface Meta {
  /** Plus haut total de points atteint : un niveau ne redescend jamais */
  pointsFloor: number;
  lastBackup: string | null;
  welcomed: boolean;
  /** Dernière avancée envoyée au serveur */
  sent: string;
  /** Dernier fichier lu, par courtier */
  imported: Record<string, IsoDate>;
  opensOn: "analyse" | "islands";
  /** L'épargne du mois devinée dans les fichiers a été confirmée ou corrigée */
  savingChecked: boolean;
  /** Dernier rappel de versement donné au serveur */
  reminder: string;
}
export const emptyMeta = (): Meta => ({ pointsFloor: 0, lastBackup: null, welcomed: false, sent: "", imported: {}, opensOn: "analyse", savingChecked: false, reminder: "" });

type Setting = { key: "profile"; value: Profile } | { key: "progress"; value: Progress } | { key: "meta"; value: Meta };

/** Le coffre : une base par compte, dans le navigateur de l'appareil. Rien de ce qu'elle contient ne part au serveur. */
export class Vault extends Dexie {
  assets!: Table<Asset, string>;
  movements!: Table<Movement, string>;
  estimates!: Table<Estimate, string>;
  decisions!: Table<Decision, string>;
  settings!: Table<Setting, string>;
  series!: Table<Series, string>;
  quotes!: Table<Quote, string>;
  rates!: Table<Rates, string>;

  constructor(readonly userId: string) {
    super(`premier-million-${userId}`);
    this.version(1).stores({ assets: "id", movements: "id", estimates: "id", decisions: "id", settings: "key", series: "instrument", quotes: "instrument", rates: "currency" });
  }

  async load(): Promise<{ facts: Facts; market: Market; meta: Meta }> {
    const [assets, movements, estimates, decisions, settings, series, quotes, rates] = await Promise.all([
      this.assets.toArray(), this.movements.toArray(), this.estimates.toArray(), this.decisions.toArray(), this.settings.toArray(), this.series.toArray(), this.quotes.toArray(), this.rates.toArray(),
    ]);
    const setting = <K extends Setting["key"]>(key: K) => settings.find((s): s is Extract<Setting, { key: K }> => s.key === key)?.value;
    return {
      facts: { assets, movements, estimates, decisions, profile: { ...defaultProfile(), ...setting("profile") } as Profile, progress: { ...emptyProgress(), ...setting("progress") } as Progress },
      market: { series: new Map(series.map((s) => [s.instrument, s])), quotes: new Map(quotes.map((q) => [q.instrument, q])), rates: new Map(rates.map((r) => [r.currency, r])), recent: new Map() },
      meta: { ...emptyMeta(), ...setting("meta") } as Meta,
    };
  }

  /** Enregistre seulement ce qui a changé, d'un seul tenant : soit tout passe, soit rien. */
  async save(before: Facts, after: Facts): Promise<void> {
    await this.transaction("rw", [this.assets, this.movements, this.estimates, this.decisions, this.settings], async () => {
      await sync(this.assets, before.assets, after.assets);
      await sync(this.movements, before.movements, after.movements);
      await sync(this.estimates, before.estimates, after.estimates);
      await sync(this.decisions, before.decisions, after.decisions);
      if (before.profile !== after.profile) await this.settings.put({ key: "profile", value: after.profile });
      if (before.progress !== after.progress) await this.settings.put({ key: "progress", value: after.progress });
    });
  }

  saveMeta(meta: Meta): Promise<unknown> {
    return this.settings.put({ key: "meta", value: meta });
  }
}

/** Les objets ne sont jamais modifiés sur place : une autre référence veut dire un changement. */
async function sync<T extends { id: string }>(table: Table<T, string>, before: T[], after: T[]): Promise<void> {
  if (before === after) return;
  const old = new Map(before.map((x) => [x.id, x]));
  const changed: T[] = [];
  for (const x of after) {
    if (old.get(x.id) !== x) changed.push(x);
    old.delete(x.id);
  }
  if (old.size) await table.bulkDelete([...old.keys()]);
  if (changed.length) await table.bulkPut(changed);
}

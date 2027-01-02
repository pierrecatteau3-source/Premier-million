import type { Slate } from "@shared/bets";
import { api, ServerError } from "@/data/api";
import { app, useApp } from "@/data/app";
import { Store, useStore } from "@/data/store";
import { calls, waiting } from "@/domain/bets";
import { groups } from "./groupList";
import { nav } from "./nav";

interface BetsState {
  /** null : pas encore reçus */
  slate: Slate | null;
  error: string;
}
const EVERY = 60_000;

/** Les défis et l'ardoise vivent sur le serveur. On les relit au démarrage, au retour sur l'appli, et chaque minute sur les îles. */
class Bets extends Store<BetsState> {
  private owner = "";
  private asked = 0;
  /** Une notification touchée : les îles montrent ce qui attend en arrivant */
  called = false;

  constructor() {
    super({ slate: null, error: "" });
    app.subscribe(() => {
      const id = app.state.phase === "ready" ? (app.state.me?.id ?? "") : "";
      if (id === this.owner) return;
      this.owner = id;
      this.asked = 0;
      this.called = false;
      this.set({ slate: null, error: "" });
      void this.load();
    });
    const look = (): void => {
      if (document.visibilityState === "visible") void this.load();
    };
    document.addEventListener("visibilitychange", look);
    setInterval(() => { if (nav.state.view === "islands") look(); }, EVERY);
  }

  get me(): string {
    return this.owner;
  }

  /** Relit tout, au plus une fois par demi-minute sauf demande. */
  async load(force = false): Promise<void> {
    if (!this.owner || (!force && Date.now() - this.asked < EVERY / 2)) return;
    const { owner } = this;
    this.asked = Date.now();
    try {
      /* Les groupes disent à quoi ressemblent les adversaires : il les faut avant le premier film */
      const [slate] = await Promise.all([api.bets(), groups.load()]);
      if (this.owner === owner) this.set({ slate, error: "" });
    } catch (e) {
      this.asked = 0;
      if (this.owner === owner) this.set({ error: e instanceof ServerError ? e.message : "Les défis ne répondent pas" });
    }
  }

  /** Fait quelque chose sur le serveur, puis relit : l'écran ne montre que ce qui est vraiment écrit. */
  async act<T>(action: Promise<T>): Promise<T> {
    try {
      return await action;
    } finally {
      await this.load(true);
    }
  }

  /** Il l'a vu : plus de pastille pour ça. */
  see(id: string): void {
    const { slate } = this.state;
    if (!slate?.bets.some((b) => b.id === id && b.fresh)) return;
    this.set({ slate: { ...slate, bets: slate.bets.map((b) => (b.id === id ? { ...b, fresh: false } : b)) } });
    void api.seeBet(id).catch(() => undefined);
  }
}

export const bets = new Bets();
export const useBets = (): BetsState => useStore(bets);
/** Combien de choses m'attendent : à l'Arène, et en tout avec les dettes à confirmer. */
export function useWaiting(): { arena: number; all: number } {
  const { slate } = useBets();
  const { me, view } = useApp();
  return slate && me ? { arena: calls(slate, me.id, view.ledger.today), all: waiting(slate, me.id, view.ledger.today) } : { arena: 0, all: 0 };
}

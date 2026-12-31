import { app } from "@/data/app";
import { Store, useStore } from "@/data/store";
import type { Period } from "@/domain/evolution";
import type { Asset, Movement, Progress } from "@/domain/types";

/** Où l'on est dans l'appli, et ce qui s'ouvre par-dessus. Les îles ont leur propre état, dans game.ts. */

export type View = "start" | "analyse" | "add" | "settings" | "islands";
export type Tab = "sources" | "infos" | "data";
export type Filter = { type: "pillar"; pillar: number } | { type: "asset"; id: string };

export type DialogState =
  | { type: "asset"; asset: Asset }
  | { type: "noted" | "estimate"; assetId: string }
  | { type: "movement"; assetId: string; kind: Movement["type"]; movement?: Movement }
  | { type: "bitpanda" | "restore" | "password" | "deleteAccount" | "admin" | "install" | "newGroup" | "joinGroup" | "actions" };

export interface NavState {
  view: View;
  /** Change à chaque arrivée sur un écran : il repart alors de zéro */
  visit: number;
  tab: Tab;
  /** Ce que « Ajouter » ouvre en arrivant : un courtier, « hand », ou rien */
  source: string | null;
  /** La catégorie proposée pour noter à la main */
  pillar: number;
  /** Analyse : une catégorie ou un placement seulement */
  filter: Filter | null;
  /** La période de toutes les courbes */
  period: Period;
  dialog: DialogState | null;
  bubble: string;
  /** Les îles se préparent : leur écran d'attente est affiché */
  arriving: boolean;
  /** L'île sous les yeux, ou MAP pour la carte de l'archipel */
  island: number;
  /** Pio raconte, un film ou une fête : rien ne s'affiche par-dessus */
  busy: boolean;
}

/** À la place d'une île : la carte. */
export const MAP = -1;

type Won = (achievements: string[], quests: string[]) => void;

const START: NavState = { view: "analyse", visit: 0, tab: "sources", source: null, pillar: 0, filter: null, period: "year", dialog: null, bubble: "", arriving: false, island: 0, busy: false };

class Nav extends Store<NavState> {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private party: Won | null = null;
  /** Ramène à la carte. Les îles le donnent en arrivant */
  showMap: ((e?: { detail: number }) => void) | null = null;
  private missed: [achievements: string[], quests: string[]] = [[], []];

  constructor() {
    super(START);
    app.onSaveFailed = () => this.say("L'enregistrement a échoué. Libère de la place sur l'appareil, puis réessaie.", 6000);
    app.onWon((achievements, quests) => {
      if (this.party) return this.party(achievements, quests);
      this.missed[0].push(...achievements);
      this.missed[1].push(...quests);
    });
    app.subscribe(() => {
      if (app.state.phase === "signedOut") this.missed = [[], []];
    });
  }

  /** Un compte vient de s'ouvrir : ses placements d'abord s'il est tout neuf, sinon l'écran choisi dans les réglages. */
  begin(): void {
    const { facts, meta } = app.state;
    const view = !meta.welcomed && !facts.assets.length ? "start" : meta.opensOn;
    this.set({ ...START, visit: this.state.visit + 1, view, arriving: view === "islands" });
  }

  go(view: View, more: Partial<Pick<NavState, "tab" | "source" | "pillar" | "filter">> = {}): void {
    const arriving = view === "islands" && (this.state.view !== "islands" || this.state.arriving);
    this.set({ source: null, filter: null, ...more, view, visit: this.state.visit + 1, arriving, ...(arriving ? { island: 0 } : {}), dialog: null });
    window.scrollTo(0, 0);
  }

  focusOn(filter: Filter | null): void {
    this.set({ filter });
    window.scrollTo(0, 0);
  }

  open(dialog: DialogState): void {
    this.set({ dialog });
  }
  closeDialog(): void {
    this.set({ dialog: null });
  }

  say(bubble: string, ms = 3000): void {
    clearTimeout(this.timer);
    this.set({ bubble });
    this.timer = setTimeout(() => this.set({ bubble: "" }), ms);
  }

  /** Les îles fêtent ce qui se gagne. Fermées, elles le fêteront à leur prochaine ouverture. */
  celebrate(party: Won | null): void {
    this.party = party;
    const [achievements, quests] = this.missed;
    if (!party || achievements.length + quests.length === 0) return;
    this.missed = [[], []];
    party(achievements, quests);
  }
}

export const nav = new Nav();
export const useNav = (): NavState => useStore(nav);

/** La qualité de l'image des îles. */
export const IMAGES = [
  { name: "Nette", text: "Le rendu le plus détaillé. C'est le réglage de départ." },
  { name: "Fluide", text: "Un peu moins fin, avec des mouvements plus souples." },
  { name: "Légère", text: "Pour un petit appareil ou une batterie faible." },
] as const;
export const saveImage = (image: Progress["image"]): void => app.commit((f) => ({ ...f, progress: { ...f.progress, image } }));

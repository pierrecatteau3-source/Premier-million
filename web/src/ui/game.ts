import { app } from "@/data/app";
import { ownedFlags } from "@/data/progress";
import { Store, useStore } from "@/data/store";
import { climb, isBalanced, project, STORM_DROP, sum, weights } from "@/domain/analysis";
import type { Period } from "@/domain/evolution";
import { plural } from "@/domain/format";
import { isGated, isOpen, nextIsland, openKey, unlockHint, visitKey } from "@/domain/unlocks";
import { PILLARS, type Asset, type Movement, type PerPillar } from "@/domain/types";
import { AMARRES, ANALYSE, calme, CORPS, FAMILLES, Ile, OBJETS, PAR_FAMILLE, PAR_ID, PAR_LIEU, PILIERS, SECRETS, VOLCAN } from "@/engine";

export const HOME = 0, WEALTH = 1, THEATRE = 3, SETTINGS = 4;
export const YEARS = [0, 1, 5, 10, 20];

export type DialogState =
  | { type: "asset"; asset?: Asset }
  | { type: "movement"; assetId: string; kind: Movement["type"]; movement?: Movement }
  | { type: "estimate"; assetId: string }
  /** `back` : ouvert depuis « Ajoute ce que tu as déjà », on y revient en fermant */
  | { type: "holdings" | "file" | "bitpanda" | "restore"; back?: boolean }
  | { type: "profile" | "import" | "password" | "deleteAccount" | "admin" | "install" | "newGroup" | "joinGroup" };

/** Les grands panneaux, ouverts par un objet de l'île. */
export type Board = "friends" | "history" | "portfolio" | "analysis" | "collection" | "data" | "trophies";

/** Les questions du tout début, dans l'ordre, puis l'arrivée d'une île. */
export type IntroStep = "back" | "hello" | "mist" | "goal" | "saving" | "birth" | "owned" | "later";
export type Story = { step: IntroStep } | { step: "island"; island: number };

/** Les objets de chaque île, en plus de Pio et des repères numérotés. */
export const PLACES: Record<number, string[]> = { 0: ["maison", "camp"], 1: ["coffre", "gonfler", "tableau"], 2: ["pancarte", "machine"], 3: ["rideau"], 4: ["coffre"], 5: [] };
/** Ces objets ouvrent un grand panneau. */
const BOARDS: Record<string, Board> = { "0:camp": "friends", "1:coffre": "history", "1:tableau": "portfolio", "2:pancarte": "analysis", "3:rideau": "collection", "4:coffre": "data" };

export interface UiState {
  /** L'écran d'arrivée, avant la première image */
  waiting: boolean;
  /** La carte de l'archipel est affichée */
  map: boolean;
  traveling: boolean;
  island: number;
  /** Sans 3D, les repères sont rangés en grille */
  flat: boolean;
  /** L'objet touché : sa fiche est ouverte et la caméra est dessus. Vide : tout est fermé */
  spot: string;
  board: Board | null;
  /** Pio raconte : le tout début, ou une île qui sort de la brume */
  story: Story | null;
  /** Le film du volcan tourne */
  film: boolean;
  /* Accueil, Patrimoine, Réglages : le repère choisi */
  flag: number;
  asset: number;
  setting: number;
  /** La période de toutes les courbes */
  period: Period;
  /** Le portefeuille : un placement par ligne, ou rangé par pilier */
  portfolio: "each" | "pillars";
  /** Les piliers et les placements dépliés dans le portefeuille */
  unfolded: string[];
  /* Analyse */
  pillar: number;
  time: number;
  storm: boolean;
  /** Quêtes essayées sur l'île, pour voir. Rien n'est versé. */
  trials: [boolean, boolean, boolean, boolean];
  /* Théâtre */
  thing: number;
  place: number;
  places: [number, number];
  trying: number;
  /* Volcan */
  family: number;
  medal: number;
  hints: Record<number, boolean>;
  /* Par-dessus tout */
  toast: number;
  party: { title: string; text: string } | null;
  bubble: string;
  book: boolean;
  dialog: DialogState | null;
}

export interface Simulation {
  /** Un essai est en cours : quêtes, voyage dans le temps ou tempête. Sinon, ce sont les vrais chiffres */
  trying: boolean;
  before: PerPillar;
  after: PerPillar;
  total: number;
  left: number;
  share: PerPillar;
  years: number;
  balanced: boolean;
}

/** Rien d'essayé : l'île montre les vrais chiffres. */
const REAL: Pick<UiState, "storm" | "time" | "trials"> = { storm: false, time: 0, trials: [false, false, false, false] };

type Ref<T extends HTMLElement = HTMLElement> = { current: T | null };
const ref = <T extends HTMLElement = HTMLElement>(): Ref<T> => ({ current: null });
const later = (id: ReturnType<typeof setTimeout> | undefined, run: () => void, ms: number): ReturnType<typeof setTimeout> => {
  clearTimeout(id);
  return setTimeout(run, ms);
};
const fromKeyboard = (e?: { detail: number }): boolean => e?.detail === 0;

/** Tient ensemble l'écran et l'île en 3D : les gestes entrent ici, l'île et les panneaux en sortent. */
class Game extends Store<UiState> {
  readonly canvas = ref<HTMLCanvasElement>();
  readonly view = ref();
  readonly cloud = ref<HTMLButtonElement>();
  readonly labels = [ref(), ref(), ref(), ref()];
  readonly markers = ref();
  readonly pennants = ref();
  readonly title = ref();
  readonly sign = ref();

  private engine: Ile | null = null;
  private timers: Record<string, ReturnType<typeof setTimeout> | undefined> = {};
  private toasts: number[] = [];
  private parties: [title: string, text: string, ms: number][] = [];
  /** Pas de nouvelle île avant ce moment : on laisse le temps de visiter la précédente */
  private calmUntil = 0;
  private fresh = -1;
  private veiled = false;
  private introDue = false;
  private touchedAt = 0;
  private storms = 0;
  private eruptions = 0;
  private stops: (() => void)[] = [];

  constructor() {
    super({
      waiting: true, map: false, traveling: false, island: HOME, flat: false, spot: "", board: null, story: null, film: false, flag: 0, asset: 0, setting: 0, period: "month", portfolio: "each", unfolded: [], pillar: 0, ...REAL,
      thing: PAR_ID.pas!, place: 6, places: [6, CORPS], trying: -1, family: 0, medal: 0, hints: {}, toast: -1, party: null, bubble: "", book: false, dialog: null,
    });
  }

  /* ── Vie de l'île ── */
  mount(): void {
    this.set({ waiting: true, map: false, traveling: false, island: HOME, spot: "", board: null, story: null, film: false, ...REAL, trying: -1, book: false });
    this.veiled = this.introDue = false;
    this.fresh = -1;
    this.calmUntil = 0;
    window.addEventListener("keydown", this.escape);
    this.stops = [app.subscribe(() => this.push()), this.subscribe(() => this.push()), app.onWon((ids, quests) => this.celebrate(ids, quests))];
    app.onSaveFailed = () => this.say("L'enregistrement a échoué. Libère de la place sur l'appareil, puis réessaie.", 6000);
    this.timers.slow = setTimeout(() => this.arrive(false), 14_000);
    try {
      this.engine = new Ile(this.canvas.current!, this.view.current!, this.labels, "Normal", this.cloud.current, {
        ile: HOME,
        fanions: () => this.buttons(this.pennants),
        reperes: () => this.buttons(this.markers),
        versIle: (k) => this.goTo(k),
        versCarte: () => this.showMap(),
        trouve: () => isOpen(app.state.facts.progress.marks, VOLCAN),
        secret: (id) => this.mark(id),
        toucher: (spot) => this.touch(spot),
        vide: () => this.touchNothing(),
        finFilm: () => this.endFilm(),
        pret: (plunge) => this.arrive(plunge),
      });
      const { image } = app.state.facts.progress;
      if (image) this.engine.imager(image);
      this.push();
    } catch (e) {
      /* Pas de 3D sur cet appareil : tout reste accessible, à plat */
      console.warn("L'île en 3D n'a pas pu démarrer.", e);
      this.engine = null;
      this.set({ flat: true });
      this.arrive(false);
    }
  }

  unmount(): void {
    window.removeEventListener("keydown", this.escape);
    for (const stop of this.stops) stop();
    this.stops = [];
    for (const id of Object.values(this.timers)) clearTimeout(id);
    this.timers = {};
    this.toasts = [];
    this.parties = [];
    this.engine?.arreter();
    this.engine = null;
    this.state = { ...this.state, toast: -1, party: null, bubble: "", dialog: null, board: null, story: null, spot: "", film: false };
  }

  private buttons({ current }: Ref): ArrayLike<HTMLElement> {
    return current ? current.getElementsByTagName("button") : [];
  }

  /** L'écran d'arrivée laisse la place à la plongée, puis aux panneaux. */
  private arrive(plunge: boolean): void {
    if (!this.state.waiting) return;
    clearTimeout(this.timers.slow);
    this.set({ waiting: false, traveling: plunge });
    if (plunge) this.timers.route = later(this.timers.route, () => this.set({ traveling: false }), 2050);
    this.timers.day = setTimeout(() => {
      const now = new Date();
      if (now.getHours() < 5) this.mark("lune");
      if (now.getMonth() === 0 && now.getDate() === 1) this.mark("feux");
    }, 4200);
    if (!app.state.meta.welcomed && !app.state.facts.assets.length) this.timers.welcome = setTimeout(() => { this.introDue = true; this.flow(); }, plunge ? 2300 : 300);
  }

  /** Envoie au moteur des tailles et des parts. Il ne s'en sert que si elles ont changé. */
  private sent = "";
  private push(): void {
    const s = this.state;
    if (s.flat) this.lay();
    if (app.state.phase !== "ready") return;
    this.timers.flow = later(this.timers.flow, () => this.flow(), 350);
    if (!this.engine) return;
    const { facts, view } = app.state;
    const { value, holdings } = view.context;
    const sim = this.simulate();
    const nests = this.nests();
    const owned = ownedFlags(facts);
    const worn = OBJETS.map((o) => facts.progress.worn.includes(o.id));
    const way = climb(view.context.wealth, facts.profile.goal);
    const { marks } = facts.progress;
    const closed = [WEALTH, ANALYSE, THEATRE].filter((i) => !isOpen(marks, i));
    const smoke = isOpen(marks, VOLCAN);
    const message = JSON.stringify([closed, smoke, sim, s.storm, s.time, nests, owned, worn, s.place, s.thing, s.trying, way, facts.profile, holdings.map((h) => [h.asset.id, h.value, h.gainRatio])]);
    if (message === this.sent) return;
    this.sent = message;
    this.engine.voiler(closed, smoke, !this.veiled);
    this.veiled = true;
    /* L'anneau d'un quartier se remplit jusqu'à sa cible. Sans répartition choisie, il montre sa part de l'île */
    PILIERS.forEach((p, i) => { p.cible = view.plan.chosen ? Math.max(1, facts.profile.targets[i]!) : 100; });
    this.engine.afficher(weights(view.context.pillars));
    /* Les bâtiments sont dessinés pour environ 45 000 € : on ramène chaque île à une taille voisine, plus petite au début, plus grande ensuite */
    const size = sim.total > 0 ? (45_557 * Math.max(0.55, Math.min(1.5, (sim.total / 45_557) ** 0.2))) / sim.total : 0;
    const scale = (values: PerPillar): number[] => values.map((v) => v * size);
    this.engine.vitesse = Math.max(0.3, Math.min(2.6, facts.profile.monthlySaving / 1200));
    this.engine.regler(scale(sim.after), Math.max(1, sim.total * size), s.storm, s.storm ? scale(sim.before) : null, sim.balanced, !s.storm && sim.years ? 0.35 + s.time * 0.13 : 0);
    this.engine.montrer({ passee: way.previous !== null, part: way.part }, holdings.slice(0, AMARRES.length).map((h) => ({ p: PILLARS.indexOf(h.asset.pillar), taille: value > 0 ? h.value / value : 0, gain: h.gainRatio })));
    this.engine.habiller(worn, owned, this.shelf(), s.trying);
    this.engine.eclore(nests);
  }

  /** Sans 3D : les étiquettes en grille, sous le ciel. */
  private lay(): void {
    const { map, island } = this.state;
    const wide = window.innerWidth > 1080;
    /* `from` : la première ligne libre. Une ligne fait deux étiquettes */
    const place = (list: ArrayLike<HTMLElement>, shown: boolean, from = 0): void => {
      for (let i = 0; i < list.length; i++) Object.assign(list[i]!.style, { transform: `translate(${wide ? 430 + (i % 2) * 260 : 18 + (i % 2) * 175}px, ${(wide ? 130 : 260) + (from + (i >> 1)) * (wide ? 84 : 58)}px)`, visibility: shown ? "visible" : "hidden", opacity: "1" });
    };
    const districts = !map && island === ANALYSE;
    queueMicrotask(() => {
      place(this.labels.map((r) => r.current).filter((el): el is HTMLElement => !!el), districts);
      place(this.buttons(this.pennants), map);
      place(this.buttons(this.markers), !map, districts ? 2 : 0);
    });
  }

  /* ── Voyages ── */
  get foundVolcano(): boolean {
    return "boussole" in app.state.facts.progress.marks;
  }

  showMap(e?: { detail: number }): void {
    if (this.state.map || this.state.film) return;
    clearTimeout(this.timers.route);
    clearTimeout(this.timers.board);
    this.leave();
    this.set({ map: true, spot: "", traveling: false, ...REAL, trying: -1, book: false });
    this.focus(this.sign, e);
    this.engine?.aller(-1);
  }

  /** Va sur une île. `then` : l'objet à ouvrir une fois arrivé. */
  goTo(island: number, e?: { detail: number }, then = ""): void {
    const s = this.state;
    if (s.film) return;
    if (!isOpen(app.state.facts.progress.marks, island)) {
      const hint = unlockHint(app.state.view.context, island);
      if (hint) this.say(`Encore dans la brume. ${hint}.`, 3200);
      return;
    }
    if (!s.map && s.island === island) return then ? this.openSpot(then) : undefined;
    const quick = calme() || !this.engine;
    clearTimeout(this.timers.route);
    clearTimeout(this.timers.board);
    if (!s.map) this.leave();
    const first = isGated(island) && !(visitKey(island) in app.state.facts.progress.marks);
    if (island === this.fresh) this.calmUntil = Date.now() + 25_000;
    const next = { map: false, book: false, spot: "", island, ...REAL, trying: s.trying >= 0 && OBJETS[s.trying]!.ile === island ? s.trying : -1 };
    if (island === VOLCAN && !this.foundVolcano) {
      /* Il ne se montre qu'une fois comme ça */
      this.engine?.montrerCible("");
      if (this.engine?.filmer()) return this.set({ ...next, story: null, traveling: false, film: true });
      this.timers.found = later(this.timers.found, () => this.discoverVolcano(), 300);
    }
    this.set({ ...next, traveling: !quick });
    this.focus(this.title, e);
    this.engine?.aller(island);
    const arrived = (): void => {
      this.set({ traveling: false });
      if (then) this.openSpot(then);
      else if (first && !this.state.story) this.engine?.visiter(this.targets());
      if (first) this.mark(visitKey(island));
    };
    if (quick) arrived();
    else this.timers.route = setTimeout(arrived, s.map ? 1250 : 1750);
  }

  /** On quitte l'île tout juste ouverte : la suivante peut arriver bientôt. */
  private leave(): void {
    if (this.state.island === this.fresh && !this.state.map) this.calmUntil = Math.min(this.calmUntil, Date.now() + 1500);
  }

  skipFilm(): void {
    this.engine?.couperFilm();
  }
  private endFilm(): void {
    this.set({ film: false });
    this.discoverVolcano();
  }
  private discoverVolcano(): void {
    this.set({ family: SECRETS, medal: PAR_ID.boussole! });
    this.mark("boussole");
    this.mark(visitKey(VOLCAN));
    this.celebrateWith("Île cachée trouvée", "Un arc-en-ciel à poser sur l'île Patrimoine", 4600);
    this.engine?.eruption(1.5);
  }

  private focus(target: Ref, e?: { detail: number }): void {
    if (fromKeyboard(e)) requestAnimationFrame(() => target.current?.focus({ preventScroll: true }));
  }

  /* ── Toucher l'île ── */
  /** Tout ce qui se touche sur l'île affichée. */
  targets(): string[] {
    const { island } = this.state;
    const { holdings } = app.state.view.context;
    const count = [2, Math.min(holdings.length, AMARRES.length), PILIERS.length, CORPS, 4, FAMILLES.length + 1][island]!;
    return [...Array.from({ length: count }, (_, i) => String(i)), ...PLACES[island]!, "pio"];
  }

  /** Un objet touché : la caméra s'approche et sa fiche s'ouvre. Touché encore : on revient. */
  touch(spot: string): void {
    const s = this.state;
    if (s.story || s.map || s.film || s.traveling) return;
    const now = Date.now();
    const again = now - this.touchedAt < 350;
    this.touchedAt = now;
    if (again) return;
    if (spot === s.spot) return this.closeSpot();
    const i = /^\d+$/.test(spot) ? Number(spot) : -1;
    if (s.island === VOLCAN && i >= FAMILLES.length) {
      this.engine?.eruption(1.25);
      if (++this.eruptions >= 10) this.mark("volcan");
      return;
    }
    this.openSpot(spot);
    if (s.island === VOLCAN && i >= 0) this.hatch(i);
  }

  openSpot(spot: string): void {
    const { island } = this.state;
    const i = /^\d+$/.test(spot) ? Number(spot) : -1;
    clearTimeout(this.timers.board);
    if (i >= 0) {
      if (island === HOME) this.set({ flag: i });
      else if (island === WEALTH) this.set({ asset: i });
      else if (island === ANALYSE) this.choosePillar(i);
      else if (island === THEATRE) this.openPlace(i);
      else if (island === SETTINGS) this.set({ setting: i });
      else if (island === VOLCAN) this.openFamily(i);
      if (island !== ANALYSE && island !== THEATRE && (island !== WEALTH || i < AMARRES.length)) this.engine?.viser2(i);
    }
    this.set({ spot, storm: false });
    this.engine?.approcher(this.focusOf(island, spot, i));
    if (island === SETTINGS && i === 3) return this.openBook();
    const board = BOARDS[`${island}:${spot}`];
    if (board === "analysis") this.backToReal();
    const open = board ? () => this.set({ board }) : island === WEALTH && spot === "gonfler" ? () => this.open({ type: "asset" }) : null;
    if (!open) return;
    /* On voit d'abord la caméra s'approcher */
    if (calme() || !this.engine) open();
    else this.timers.board = setTimeout(open, 620);
  }

  /** Où regarde la caméra quand un objet est ouvert. */
  private focusOf(island: number, spot: string, i: number): string | null {
    /* La machine à voyager change toute l'île : on la garde en entier sous les yeux */
    if (island === ANALYSE && spot === "machine") return null;
    if (island === WEALTH && i >= AMARRES.length) return null;
    /* Un socle sert à habiller Pio : c'est lui qu'on regarde */
    return island === THEATRE && i >= 0 ? "pio" : spot;
  }

  closeSpot(): void {
    clearTimeout(this.timers.board);
    if (this.state.spot === "nuage") this.set({ storm: false });
    this.set({ spot: "" });
    this.engine?.approcher(null);
  }

  openBoard(board: Board): void {
    if (board === "analysis") this.backToReal();
    this.set({ board });
  }
  closeBoard(): void {
    this.set({ board: null });
    if (this.state.spot && this.state.spot !== "pio") this.closeSpot();
  }
  /** D'un grand panneau à un objet de l'île. */
  fromBoard(spot: string): void {
    this.set({ board: null });
    this.openSpot(spot);
  }
  closeBook(): void {
    this.set({ book: false });
    if (this.state.spot === "3") this.closeSpot();
  }

  /** Un toucher dans le vide : la fiche se ferme. S'il n'y en a pas, tout ce qui se touche brille un instant. */
  private touchNothing(): void {
    const { story, spot, traveling, film, map } = this.state;
    if (story || traveling || film || map) return;
    if (spot) return this.closeSpot();
    this.engine?.approcher(null);
    this.engine?.visiter(this.targets());
  }

  private escape = (e: KeyboardEvent): void => {
    const { dialog, board, book, spot, film } = this.state;
    if (e.key !== "Escape" || dialog || board || book) return;
    if (film) this.skipFilm();
    else if (spot) this.closeSpot();
  };

  wholeIsland(): void {
    this.closeSpot();
  }

  /** La place prise par une fiche, à droite ou en bas : l'île se décale pour rester visible. */
  footprint(right: number, bottom: number): void {
    this.engine?.caler(right, bottom);
  }

  /* ── Pio raconte ── */
  /** Une étape du tout début. Chaque réponse est enregistrée tout de suite. */
  tell(step: IntroStep): void {
    if (step === "mist") this.showMap();
    else {
      if (this.state.map || this.state.island !== HOME) this.goTo(HOME);
      const spot = { back: "pio", hello: "pio", goal: "1", saving: "maison", birth: "pio", owned: null, later: null }[step];
      this.engine?.approcher(spot, spot === "1" ? 0.62 : spot === "pio" ? 0.42 : undefined);
    }
    this.set({ story: { step } });
  }

  /** Fin du début, réponses données ou pas. */
  endIntro(): void {
    this.set({ story: null });
    app.setMeta({ welcomed: true });
    if (this.state.map) this.goTo(HOME);
    else this.engine?.approcher(null);
  }

  private reveal(island: number): void {
    this.fresh = island;
    this.calmUntil = Date.now() + 25_000;
    this.closeSpot();
    this.set({ story: { step: "island", island } });
    this.showMap();
    /* La brume se lève une fois la carte en vue */
    this.timers.mist = setTimeout(() => this.mark(openKey(island)), calme() || !this.engine ? 0 : 1500);
  }

  /** Après une île présentée : on y va, ou on reste sur la carte. */
  endReveal(go: boolean): void {
    const { story } = this.state;
    if (story?.step !== "island") return;
    clearTimeout(this.timers.mist);
    this.mark(openKey(story.island));
    this.set({ story: null });
    if (go) this.goTo(story.island);
  }

  /** Une chose à la fois : la fin du début, puis une île qui s'ouvre, puis les fêtes en attente. */
  private flow(): void {
    const s = this.state;
    if (app.state.phase !== "ready" || s.waiting || s.traveling || s.dialog || s.board || s.film || s.book) return;
    if (s.story) {
      if (s.story.step !== "island" && app.state.facts.movements.length) this.endIntro();
      return;
    }
    if (this.introDue) {
      this.introDue = false;
      return this.tell(Object.keys(app.state.facts.progress.unlocked).length ? "back" : "hello");
    }
    const idle = !s.spot && !this.simulate().trying && s.trying < 0 && s.toast < 0 && !s.party;
    const next = nextIsland(app.state.view.context);
    if (next !== null && idle) {
      const wait = this.calmUntil - Date.now();
      if (wait <= 0) return this.reveal(next);
      this.timers.flow = later(this.timers.flow, () => this.flow(), wait + 50);
    }
    if (s.toast < 0) this.nextToast();
    if (!s.party) this.nextParty();
  }

  /* ── Île Analyse ── */
  simulate(): Simulation {
    const { pillars } = app.state.view.context;
    const { plan } = app.state.view;
    const { trials, time, storm } = this.state;
    const grown = pillars.map((v, i) => v + (trials[i] ? plan.missing[i]! : 0)) as PerPillar;
    const base = sum(grown);
    const years = YEARS[time]!;
    const total = years ? project(base, app.state.facts.profile.monthlySaving, years) : base;
    const before = grown.map((v) => (base > 0 ? (v / base) * total : 0)) as PerPillar;
    const after = before.map((v, i) => (storm ? v * (1 - STORM_DROP[i]!) : v)) as PerPillar;
    const left = sum(after);
    return { trying: storm || years > 0 || trials.some(Boolean), before, after, total, left, share: weights(after), years, balanced: plan.chosen && isBalanced(after, app.state.facts.profile.targets) };
  }

  /** Fin des essais : l'île reprend ses vrais chiffres. */
  backToReal(): void {
    if (!this.simulate().trying) return;
    this.set({ ...REAL, spot: this.state.spot === "nuage" ? "" : this.state.spot });
  }

  choosePillar(i: number): void {
    this.set({ pillar: i });
    this.engine?.choisir(i);
  }

  tryQuest(i: number): void {
    const trials = [...this.state.trials] as UiState["trials"];
    trials[i] = !trials[i];
    this.set({ trials, time: 0, storm: false });
    this.engine?.approcher(null);
    this.choosePillar(i);
    if (trials[i] && this.simulate().balanced) {
      if (!calme()) this.engine?.gerbe();
      this.celebrateWith("Voilà l'île droite", "Reste à verser pour de vrai", 3200);
    }
  }

  toggleStorm(): void {
    if (!(app.state.view.context.value > 0)) return this.say("Rien à secouer : ton île est encore vide");
    const storm = !this.state.storm;
    this.set({ storm, spot: storm ? "nuage" : "", time: 0 });
    this.engine?.approcher(null);
    if (!storm) return;
    this.mark("orage");
    if (++this.storms >= 10) this.mark("eclair");
  }

  travel(time: number): void {
    if (YEARS[time] === 20) this.mark("fusee");
    this.set({ time, storm: false });
  }

  /* ── Théâtre ── */
  /** Un socle par emplacement de Pio : l'objet qu'il y porte, ou -1. */
  shelf(trying = this.state.trying): number[] {
    const { worn, unlocked } = app.state.facts.progress;
    return Array.from({ length: CORPS }, (_, place) => (trying >= 0 && OBJETS[trying]!.lieu === place ? trying : (PAR_LIEU[place]!.find((o) => worn.includes(o.id) && o.id in unlocked)?.n ?? -1)));
  }

  show(n: number): void {
    const place = OBJETS[n]!.lieu;
    const places = [...this.state.places] as UiState["places"];
    places[place < CORPS ? 0 : 1] = place;
    this.set({ place, places, thing: n });
    if (this.engine && place < CORPS) this.engine.choixI[THEATRE] = place;
  }

  toTheatre(n: number, e?: { detail: number }): void {
    this.show(n);
    const place = OBJETS[n]!.lieu;
    this.goTo(THEATRE, e, place < CORPS ? String(place) : "pio");
  }

  openPlace(place: number): void {
    if (place === this.state.place) return;
    const list = PAR_LIEU[place]!;
    const { worn, unlocked } = app.state.facts.progress;
    this.show((list.find((o) => worn.includes(o.id)) ?? list.find((o) => o.id in unlocked) ?? list[0]!).n);
    this.set({ trying: -1 });
  }

  /** Un objet choisi dans une liste : on le regarde, rien ne change sur Pio. */
  pick(n: number): void {
    this.show(n);
    if (this.state.trying !== n) this.set({ trying: -1 });
  }

  /** Met un objet gagné, ou le retire. */
  wear(n: number): void {
    const { id, lieu } = OBJETS[n]!;
    if (!(id in app.state.facts.progress.unlocked)) return;
    app.commit((f) => {
      const { worn } = f.progress;
      const on = !worn.includes(id);
      /* Un seul objet par emplacement de Pio */
      const others = worn.filter((w) => w !== id && !(on && lieu < CORPS && OBJETS[PAR_ID[w]!]!.lieu === lieu));
      return { ...f, progress: { ...f.progress, worn: on ? [...others, id] : others } };
    });
    this.pick(n);
  }

  /** Montrer un objet pas encore gagné : Pio le porte un moment, ou on va voir le décor sur son île. */
  preview(n: number, e?: { detail: number }): void {
    const on = this.state.trying !== n;
    const { ile } = OBJETS[n]!;
    this.set({ trying: on ? n : -1 });
    if (!on) return;
    this.say("Aperçu : pas encore gagné");
    if (ile !== THEATRE) this.goTo(ile, e);
  }

  /* ── Volcan ── */
  /** Un nid : 0 vide, 1 un œuf attend, 2 éclos. */
  nests(): number[] {
    const { hatched, unlocked } = app.state.facts.progress;
    return FAMILLES.map((_, i) => (hatched.includes(i) ? 2 : PAR_FAMILLE[i]!.every((q) => q.id in unlocked) ? 1 : 0));
  }

  openFamily(family: number): void {
    const { unlocked } = app.state.facts.progress;
    const list = PAR_FAMILLE[family]!;
    this.set({ family, medal: (list.find((q) => !(q.id in unlocked)) ?? list.at(-1)!).n });
  }

  hatch(family: number): void {
    if (this.nests()[family] !== 1) return;
    app.commit((f) => ({ ...f, progress: { ...f.progress, hatched: [...f.progress.hatched, family] } }));
    this.set({ family });
    this.celebrateWith("L'œuf a éclos", `${FAMILLES[family]!.nom} : un bébé dinosaure de plus au volcan`, 3400);
  }

  openMedal(n: number, family: number): void {
    this.set({ medal: n, family });
    this.engine?.viser2(family);
  }

  /* ── Réglages ── */
  setImage(image: 0 | 1 | 2): void {
    app.commit((f) => ({ ...f, progress: { ...f.progress, image } }));
    this.engine?.imager(image);
  }

  openBook(): void {
    this.set({ book: true });
    this.engine?.feuilleter();
  }

  open(dialog: DialogState): void {
    this.set({ dialog });
  }
  /** `all` : ne pas revenir à la fenêtre d'avant. */
  closeDialog(all = false): void {
    const { dialog } = this.state;
    if (!all && dialog && "back" in dialog && dialog.back) return this.open({ type: "import" });
    this.set({ dialog: null });
    if (this.state.spot === "gonfler") this.closeSpot();
  }

  /* ── Fêtes ── */
  /** Un secret découvert, retenu une fois pour toutes. */
  mark(id: string): void {
    if (id in app.state.facts.progress.marks) return;
    app.commit((f) => ({ ...f, progress: { ...f.progress, marks: { ...f.progress.marks, [id]: app.state.view.ledger.today } } }));
  }

  private celebrate(ids: string[], quests: string[]): void {
    const { unlocked } = app.state.facts.progress;
    for (const q of quests) this.celebrateWith("Quête finie", `${PILIERS[PILLARS.indexOf(q.split(":")[1] as (typeof PILLARS)[number])]!.nom} : 60 points de plus`, 3400);
    /* Un import peut en faire gagner vingt d'un coup : on en montre trois, et on compte le reste */
    const { marks } = app.state.facts.progress;
    const fresh = ids.filter((id) => id !== "boussole").map((id) => PAR_ID[id]!);
    const shown = fresh.length > 4 ? fresh.slice(0, 3) : fresh;
    this.toasts.push(...shown);
    if (fresh.length > shown.length) this.celebrateWith(`${plural(fresh.length, "succès", "succès")} d'un coup`, this.foundVolcano ? "Tous t'attendent au volcan" : isOpen(marks, THEATRE) ? "Leurs objets t'attendent au théâtre" : "Pio garde leurs objets au chaud", 4200);
    FAMILLES.forEach((f, i) => {
      const list = PAR_FAMILLE[i]!;
      if (list.every((q) => q.id in unlocked) && list.some((q) => ids.includes(q.id))) this.celebrateWith("Catégorie complète", f.nom + (this.foundVolcano ? " : un œuf t'attend au volcan" : " : Pio a trouvé un œuf, il ne sait pas encore où le poser"), 3800);
    });
  }

  private nextToast(): void {
    const toast = this.toasts.shift() ?? -1;
    if (toast === this.state.toast) return;
    this.set({ toast });
    /* À la fin, `flow` montre le suivant si rien d'autre n'occupe l'écran */
    if (toast >= 0) this.timers.toast = later(this.timers.toast, () => this.set({ toast: -1 }), 3400);
  }

  private celebrateWith(title: string, text: string, ms: number): void {
    this.parties.push([title, text, ms]);
    this.timers.flow = later(this.timers.flow, () => this.flow(), 60);
  }
  private nextParty(): void {
    const next = this.parties.shift();
    if (!next) return;
    this.set({ party: { title: next[0], text: next[1] } });
    this.timers.party = later(this.timers.party, () => this.set({ party: null }), next[2]);
  }

  say(bubble: string, ms = 2600): void {
    this.set({ bubble });
    this.timers.bubble = later(this.timers.bubble, () => this.set({ bubble: "" }), ms);
  }
}

export const game = new Game();
export const useGame = (): UiState => useStore(game);

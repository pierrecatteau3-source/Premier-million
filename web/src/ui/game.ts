import { app } from "@/data/app";
import { ownedFlags } from "@/data/progress";
import { Store, useStore } from "@/data/store";
import { climb, project, STORM_DROP, sum } from "@/domain/analysis";
import { plural } from "@/domain/format";
import { PILLARS, type Asset, type Movement, type PerPillar } from "@/domain/types";
import { AMARRES, ANALYSE, calme, CORPS, FAMILLES, Ile, OBJETS, PAR_FAMILLE, PAR_ID, PAR_LIEU, PILIERS, SECRETS, VOLCAN } from "@/engine";

export const HOME = 0, WEALTH = 1, THEATRE = 3, SETTINGS = 4;
export const YEARS = [0, 1, 5, 10, 20];

export type DialogState =
  | { type: "asset"; asset?: Asset }
  | { type: "movement"; assetId: string; kind: Movement["type"]; movement?: Movement }
  | { type: "estimate"; assetId: string }
  | { type: "profile" | "welcome" | "bitpanda" | "restore" | "password" | "deleteAccount" | "admin" | "install" | "newGroup" | "joinGroup" };

export interface UiState {
  /** L'écran d'arrivée, avant la première image */
  waiting: boolean;
  /** La carte de l'archipel est affichée */
  map: boolean;
  traveling: boolean;
  island: number;
  /** Sans 3D, les repères sont rangés en grille */
  flat: boolean;
  /* Accueil, Patrimoine, Réglages : le repère choisi */
  flag: number;
  asset: number;
  setting: number;
  period: number;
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
  before: PerPillar;
  after: PerPillar;
  total: number;
  left: number;
  share: PerPillar;
  years: number;
  balanced: boolean;
}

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
  private storms = 0;
  private eruptions = 0;
  private stops: (() => void)[] = [];

  constructor() {
    super({
      waiting: true, map: false, traveling: false, island: HOME, flat: false, flag: 0, asset: 0, setting: 0, period: 1, pillar: 0, time: 0, storm: false, trials: [false, false, false, false],
      thing: PAR_ID.pas!, place: 6, places: [6, CORPS], trying: -1, family: 0, medal: 0, hints: {}, toast: -1, party: null, bubble: "", book: false, dialog: null,
    });
  }

  /* ── Vie de l'île ── */
  mount(): void {
    this.set({ waiting: true, map: false, traveling: false, island: HOME, storm: false, time: 0, trying: -1, book: false });
    this.stops = [app.subscribe(() => this.push()), this.subscribe(() => this.push()), app.onWon((ids, quests) => this.celebrate(ids, quests))];
    app.onSaveFailed = () => this.say("L'enregistrement a échoué. Libère de la place sur l'appareil, puis réessaie.", 6000);
    this.timers.slow = setTimeout(() => this.arrive(false), 14_000);
    try {
      this.engine = new Ile(this.canvas.current!, this.view.current!, this.labels, "Normal", (i) => this.choosePillar(i), this.cloud.current, {
        ile: HOME,
        fanions: () => this.buttons(this.pennants),
        reperes: () => this.buttons(this.markers),
        versIle: (k) => this.goTo(k),
        versCarte: () => this.showMap(),
        trouve: () => this.foundVolcano,
        secret: (id) => this.mark(id),
        choisir: (i) => this.touch(i),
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
    for (const stop of this.stops) stop();
    this.stops = [];
    for (const id of Object.values(this.timers)) clearTimeout(id);
    this.timers = {};
    this.toasts = [];
    this.parties = [];
    this.engine?.arreter();
    this.engine = null;
    this.state = { ...this.state, toast: -1, party: null, bubble: "", dialog: null };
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
    if (!app.state.meta.welcomed && !app.state.facts.assets.length) this.timers.welcome = setTimeout(() => { if (!this.state.dialog) this.open({ type: "welcome" }); }, plunge ? 2400 : 300);
  }

  /** Envoie au moteur des tailles et des parts. Il ne s'en sert que si elles ont changé. */
  private sent = "";
  private push(): void {
    const s = this.state;
    if (s.flat) this.lay();
    if (!this.engine || app.state.phase !== "ready") return;
    const { facts, view } = app.state;
    const { value, holdings } = view.context;
    const sim = this.simulate();
    const nests = this.nests();
    const owned = ownedFlags(facts);
    const worn = OBJETS.map((o) => facts.progress.worn.includes(o.id));
    const way = climb(value, facts.profile.goal);
    const message = JSON.stringify([sim, s.storm, s.time, nests, owned, worn, s.place, s.thing, s.trying, way, facts.profile, holdings.map((h) => [h.asset.id, h.value, h.gainRatio])]);
    if (message === this.sent) return;
    this.sent = message;
    PILIERS.forEach((p, i) => { p.cible = Math.max(1, facts.profile.targets[i]!); });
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
    const left = window.innerWidth > 1080 ? 430 : 24;
    const place = (list: ArrayLike<HTMLElement>, shown: boolean): void => {
      for (let i = 0; i < list.length; i++) Object.assign(list[i]!.style, { transform: `translate(${left + (i % 2) * 170}px, ${(window.innerWidth > 1080 ? 120 : 20) + (i >> 1) * 84}px)`, visibility: shown ? "visible" : "hidden", opacity: "1" });
    };
    queueMicrotask(() => {
      place(this.labels.map((r) => r.current).filter((el): el is HTMLElement => !!el), !map && island === ANALYSE);
      place(this.buttons(this.pennants), map);
      place(this.buttons(this.markers), !map);
    });
  }

  /* ── Voyages ── */
  get foundVolcano(): boolean {
    return "boussole" in app.state.facts.progress.marks;
  }

  showMap(e?: { detail: number }): void {
    if (this.state.map) return;
    clearTimeout(this.timers.route);
    this.set({ map: true, traveling: false, storm: false, trying: -1, book: false });
    this.focus(this.sign, e);
    if (window.scrollY) window.scrollTo(0, 0);
    this.engine?.aller(-1);
  }

  goTo(island: number, e?: { detail: number }): void {
    const s = this.state;
    if (!s.map && s.island === island) return;
    const quick = calme() || !this.engine;
    clearTimeout(this.timers.route);
    if (window.scrollY) window.scrollTo(0, 0);
    this.set({ map: false, book: false, island, traveling: !quick, storm: false, trying: s.trying >= 0 && OBJETS[s.trying]!.ile === island ? s.trying : -1, time: island === ANALYSE ? s.time : 0 });
    this.focus(this.title, e);
    this.engine?.aller(island);
    if (!quick) this.timers.route = setTimeout(() => this.set({ traveling: false }), s.map ? 1150 : 1650);
    if (island === VOLCAN && !this.foundVolcano)
      this.timers.found = later(this.timers.found, () => {
        this.set({ family: SECRETS, medal: PAR_ID.boussole! });
        this.mark("boussole");
        this.celebrateWith("Île cachée trouvée", "Un arc-en-ciel à poser sur l'île Patrimoine", 4600);
        this.engine?.eruption(1.5);
      }, quick ? 60 : s.map ? 1500 : 2000);
  }

  private focus(target: Ref, e?: { detail: number }): void {
    if (fromKeyboard(e)) requestAnimationFrame(() => target.current?.focus({ preventScroll: true }));
  }

  wholeIsland(): void {
    this.engine?.dezoomer();
  }

  /** Un repère touché sur l'île, ou dans un panneau. */
  touch(i: number): void {
    const { island } = this.state;
    if (island === HOME) this.set({ flag: i });
    else if (island === WEALTH) this.set({ asset: i });
    else if (island === THEATRE) {
      const n = this.shelf()[i];
      if (n !== undefined) this.tryOn(n);
      return;
    } else if (island === SETTINGS) {
      this.set({ setting: i });
      if (i === 3) this.openBook();
    } else if (island === VOLCAN) {
      if (i >= FAMILLES.length) {
        this.engine?.eruption(1.25);
        if (++this.eruptions >= 5) this.mark("volcan");
        return;
      }
      this.openFamily(i);
      this.hatch(i);
    }
    if (island !== WEALTH || i < AMARRES.length) this.engine?.viser2(i);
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
    const { quests } = plan;
    return { before, after, total, left, share: after.map((v) => (left > 0 ? v / left : 0)) as PerPillar, years, balanced: base > 0 && (quests.length ? quests.every((i) => trials[i]) : plan.balanced) };
  }

  choosePillar(i: number): void {
    this.set({ pillar: i });
    this.engine?.choisir(i);
  }

  tryQuest(i: number): void {
    const trials = [...this.state.trials] as UiState["trials"];
    trials[i] = !trials[i];
    this.set({ trials, time: 0, storm: false });
    this.choosePillar(i);
    const { quests } = app.state.view.plan;
    if (trials[i] && quests.every((q) => trials[q])) {
      if (!calme()) this.engine?.gerbe();
      this.celebrateWith("Voilà l'île droite", "Reste à verser pour de vrai", 3200);
    }
  }

  toggleStorm(): void {
    if (!(app.state.view.context.value > 0)) return this.say("Rien à secouer : ton île est encore vide");
    const storm = !this.state.storm;
    this.set({ storm });
    if (!storm) return;
    this.mark("orage");
    if (++this.storms >= 3) this.mark("eclair");
  }

  travel(time: number): void {
    if (YEARS[time] === 10) this.mark("fusee");
    this.set({ time });
  }

  /* ── Théâtre ── */
  /** Les cinq objets sur leurs socles. */
  shelf(s: Pick<UiState, "place" | "thing"> = this.state): number[] {
    const list = PAR_LIEU[s.place]!;
    const page = Math.floor(Math.max(0, list.findIndex((o) => o.n === s.thing)) / 5);
    return list.slice(page * 5, page * 5 + 5).map((o) => o.n);
  }

  show(n: number): void {
    const place = OBJETS[n]!.lieu;
    const places = [...this.state.places] as UiState["places"];
    places[place < CORPS ? 0 : 1] = place;
    this.set({ place, places, thing: n });
    if (this.engine) this.engine.choixI[THEATRE] = PAR_LIEU[place]!.findIndex((o) => o.n === n) % 5;
  }

  toTheatre(n: number, e?: { detail: number }): void {
    this.show(n);
    this.goTo(THEATRE, e);
  }

  openPlace(place: number): void {
    if (place === this.state.place) return;
    const list = PAR_LIEU[place]!;
    const { worn, unlocked } = app.state.facts.progress;
    this.show((list.find((o) => worn.includes(o.id)) ?? list.find((o) => o.id in unlocked) ?? list[0]!).n);
    this.set({ trying: -1 });
  }

  /** Un objet touché : choisi, et mis s'il est gagné. Touché encore : retiré. */
  tryOn(n: number): void {
    const { id, lieu } = OBJETS[n]!;
    const { progress } = app.state.facts;
    const { thing, trying } = this.state;
    if (id in progress.unlocked) {
      const on = thing !== n || !progress.worn.includes(id);
      /* Un seul objet par emplacement de Pio */
      const others = progress.worn.filter((w) => w !== id && !(on && lieu < CORPS && OBJETS[PAR_ID[w]!]!.lieu === lieu));
      app.commit((f) => ({ ...f, progress: { ...f.progress, worn: on ? [...others, id] : others } }));
    }
    this.show(n);
    this.set({ trying: trying === n ? n : -1 });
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
    this.touch(2);
  }

  openBook(): void {
    /* Le livre s'ouvre sur l'île, et on peut l'appeler depuis le bas de la page */
    if (window.scrollY) window.scrollTo(0, 0);
    this.set({ book: true });
    this.engine?.feuilleter();
  }

  open(dialog: DialogState): void {
    this.set({ dialog });
  }
  closeDialog(): void {
    this.set({ dialog: null });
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
    const fresh = ids.filter((id) => id !== "boussole").map((id) => PAR_ID[id]!);
    const shown = fresh.length > 4 ? fresh.slice(0, 3) : fresh;
    for (const n of shown) {
      this.toasts.push(n);
      if (this.toasts.length === 1) this.nextToast();
    }
    if (fresh.length > shown.length) this.celebrateWith(`${plural(fresh.length, "succès", "succès")} d'un coup`, this.foundVolcano ? "Tous t'attendent au volcan" : "Ils t'attendent, là où ça fume", 4200);
    FAMILLES.forEach((f, i) => {
      const list = PAR_FAMILLE[i]!;
      if (list.every((q) => q.id in unlocked) && list.some((q) => ids.includes(q.id))) this.celebrateWith("Catégorie complète", f.nom + (this.foundVolcano ? " : un œuf t'attend au volcan" : " : un œuf t'attend, là où ça fume"), 3800);
    });
  }

  private nextToast(): void {
    this.set({ toast: this.toasts[0] ?? -1 });
    if (this.toasts.length) this.timers.toast = later(this.timers.toast, () => { this.toasts.shift(); this.nextToast(); }, 3400);
  }

  private celebrateWith(title: string, text: string, ms: number): void {
    this.parties.push([title, text, ms]);
    if (this.parties.length === 1) this.nextParty();
  }
  private nextParty(): void {
    const [next] = this.parties;
    this.set({ party: next ? { title: next[0], text: next[1] } : null });
    if (next) this.timers.party = later(this.timers.party, () => { this.parties.shift(); this.nextParty(); }, next[2]);
  }

  say(bubble: string, ms = 2600): void {
    this.set({ bubble });
    this.timers.bubble = later(this.timers.bubble, () => this.set({ bubble: "" }), ms);
  }
}

export const game = new Game();
export const useGame = (): UiState => useStore(game);

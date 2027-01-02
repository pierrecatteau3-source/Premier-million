import { NAME_LENGTH, type Group, type GroupMember, type PublicLook } from "@shared/api";
import { HATS, stakeText, type Belt, type Bet, type Hat, type Player } from "@shared/bets";
import { api } from "@/data/api";
import { app } from "@/data/app";
import { ownedFlags } from "@/data/progress";
import { Store, useStore } from "@/data/store";
import { isAwake } from "@/domain/achievements";
import { awaits, crownedBy, inOrder, isLive, loserOf, plays, pollStep, reignDays, rivalOf, sceneOf, titleBetween, winsOf, type Scene } from "@/domain/bets";
import { CHAPTERS, stepOf } from "@/domain/chapters";
import { toNext } from "@/domain/flags";
import { plural } from "@/domain/format";
import { PILLARS, type Progress } from "@/domain/types";
import { Ile, type Look, type Prize, type Seated } from "@/engine";
import { ARENE, calme, CORPS, FAMILLES, OBJETS, PAR_FAMILLE, PAR_ID, PAR_LIEU, VOLCAN } from "@/engine/catalogue";
import { mondeDe, type Palier } from "@/engine/mondes-liste";
import { AVATAR, avatar, type Avatar } from "@/engine/visages";
import { arenaGroup, colorsOf, isHere, lookOf, prizeOf } from "./arena";
import { bets } from "./betList";
import { groups } from "./groupList";
import { MAP, nav } from "./nav";
import { says } from "./pio";
import { linesFor, type Mood } from "./talk";
import { pillarName } from "./words";

export const HOME = 0, THEATRE = 3, ARENA = ARENE;
/** Les îles, dans l'ordre de la barre. */
export const ISLANDS = [HOME, ARENA, THEATRE, VOLCAN];

export type PanelId = "face" | "me" | "wardrobe" | "flag" | "world" | "chapter" | "house" | "quests" | "camp" | "bet" | "newBet" | "again" | "poll" | "board" | "statue" | "friend" | "medal" | "family" | "volcano";
/** La fiche ouverte. `n` : le drapeau, le chapitre, la médaille ou la catégorie dont elle parle. */
export interface Panel {
  id: PanelId;
  n: number;
  /** Le défi ou la question ouverte, ou celui dont on prend la revanche */
  bet?: string;
  /** L'ami dont on parle, ou qu'on défie */
  who?: string;
  /** Un défi déjà écrit, et le jour où l'on se dit qui a gagné */
  text?: string;
  until?: string;
}

/** Celui qui se bat, et ses images : il garde la tête haute, ou pas. */
export interface Fighter extends Player {
  poses: { garde: string; garde2: string; end?: string };
  face: string;
}
/** Le film d'un défi. À gauche, celui qui regarde. `fighters` null : ils prennent encore la pose. */
export interface Duel {
  bet: Bet;
  scene: Scene;
  fighters: [Fighter, Fighter] | null;
  /** La ceinture est en jeu */
  title: boolean;
  /** On le revoit : la suite est déjà connue */
  again: boolean;
}
/** La ceinture à l'honneur. entree : le champion arrive avant son combat. sacre : elle change de mains. */
export interface Gala {
  kind: "entree" | "sacre";
  who: Player;
  line: string;
  body: string;
  photo: string | null;
  colors: [light: string, dark: string];
}

/** Un ami dont le personnage se visite. */
export type Friend = GroupMember & { progress: { look: PublicLook } };

export interface UiState {
  /** La carte de l'archipel est affichée */
  map: boolean;
  traveling: boolean;
  island: number;
  /** Sans 3D, les repères sont rangés en grille */
  flat: boolean;
  panel: Panel | null;
  /** Le personnage en train d'être dessiné, pas encore gardé */
  draft: { avatar: Avatar; name: string } | null;
  /** Les objets à l'essai : il les porte sans les avoir gagnés, et les rend en partant */
  tries: number[];
  slot: number;
  /** Le groupe choisi pour l'Arène. Vide : arena.ts choisit */
  group: string;
  /** Ce que Pio est en train de dire */
  talk: { lines: string[]; i: number } | null;
  /** Les chapeaux de la honte, essayés sur quelqu'un */
  hats: Partial<Record<Hat, string>>;
  /** Le film du volcan tourne */
  film: boolean;
  /** Un drapeau se plante : les confettis, puis le monde avance */
  planting: boolean;
  raised: boolean;
  /** Le voile tendu pendant que le décor change, aux couleurs du monde qui arrive */
  veil: Palier | null;
  /** Le chapitre dont le film passe, sur tout l'écran. 0 : aucun, 4 : l'épilogue */
  chapter: number;
  duel: Duel | null;
  gala: Gala | null;
  guest: Friend | null;
  /** Les indices demandés */
  hints: Record<number, boolean>;
  /** Les visages : le sien, sous « me », et ceux des amis */
  faces: Record<string, string>;
  /* Par-dessus tout */
  toast: number;
  party: { title: string; text: string } | null;
  /** Le journal, ouvert à cette page */
  book: "" | "notes" | "slate";
  groups: boolean;
  /** La fenêtre pour noter une dette */
  owing: boolean;
}

/** Rien n'est regardé de plus que l'île : ni fiche, ni essai. */
const PLAIN: Pick<UiState, "panel" | "draft" | "tries" | "talk" | "book" | "groups" | "owing"> = { panel: null, draft: null, tries: [], talk: null, book: "", groups: false, owing: false };
/** Les places dans les gradins, et autour du feu. */
const SEATS = 12, AROUND_FIRE = 3;
/** Où il attend, devant le ring. */
const RINGSIDE = [-0.1, 2.75] as const;

type Ref<T extends HTMLElement = HTMLElement> = { current: T | null };
const ref = <T extends HTMLElement = HTMLElement>(): Ref<T> => ({ current: null });
type Timer = "slow" | "build" | "route" | "day" | "flow" | "toast" | "party" | "scene" | "veil" | "face" | "faces" | "duel" | "talk" | "gong" | "hats";

/** Ce qui manque pour que le serveur accepte le nom : on retire le reste pendant la frappe. */
export const cleanName = (text: string): string => text.normalize("NFC").replace(/[^\p{L}\p{N} '’.-]/gu, "").replace(/^[^\p{L}\p{N}]+/u, "").slice(0, NAME_LENGTH);
/** Le nom de départ, pour qui n'en choisit pas. */
const NAMELESS = "Pio";
export const nameOf = (p: Pick<Progress, "name">): string => p.name || NAMELESS;

/** Les drapeaux dont le monde est déjà en place. Avant d'avoir un personnage, rien n'attend d'être fêté. */
export const settled = ({ avatar: look, flags, cheered }: Progress): number => (look ? Math.min(flags, cheered) : flags);

/** Ce qu'une quête finie a demandé, en deux mots. */
function questName(what: string): string {
  const pillar = PILLARS.indexOf(what as (typeof PILLARS)[number]);
  if (pillar >= 0) return pillarName(pillar);
  if (what === "pourquoi") return "Une vente expliquée";
  if (what === "verser") return "Ton versement du mois";
  if (what.startsWith("coussin")) return "Ton argent de côté";
  return what.startsWith("repartition") ? "Ta répartition" : "Un placement moins lourd";
}

/** Tient ensemble l'écran et l'île en 3D : les gestes entrent ici, l'île et les fiches en sortent. */
class Game extends Store<UiState> {
  readonly canvas = ref<HTMLCanvasElement>();
  readonly view = ref();
  readonly markers = ref();
  readonly pennants = ref();

  private engine: Ile | null = null;
  private timers: Partial<Record<Timer, ReturnType<typeof setTimeout>>> = {};
  private frame = 0;
  private toasts: number[] = [];
  private parties: [title: string, text: string, ms: number][] = [];
  private touchedAt = 0;
  private eruptions = 0;
  /** Le dernier réglage envoyé au moteur, par sujet : il ne refait que ce qui a changé */
  private sent: Record<string, string> = {};
  /** À qui est chaque visage déjà dessiné */
  private drawn: Record<string, string> = {};
  /** Les images données au moteur, par adresse */
  private pictures = new Map<string, HTMLImageElement>();
  /** Pio a dit bonjour */
  private greeted = false;
  /** Ce qui suit la ceinture à l'honneur */
  private next: (() => void) | null = null;
  private stops: (() => void)[] = [];

  constructor() {
    super({ map: false, traveling: false, island: HOME, flat: false, ...PLAIN, slot: 0, group: "", hats: {}, film: false, planting: false, raised: false, veil: null, chapter: 0, duel: null, gala: null, guest: null, hints: {}, faces: {}, toast: -1, party: null });
  }

  /* ── Vie de l'île ── */
  /** La première fois, on arrive au théâtre, devant son personnage : il reste à le dessiner. Une notification, elle, mène à l'Arène. */
  mount(): void {
    const first = this.nobody;
    this.drawn = {};
    this.set({ ...PLAIN, map: false, traveling: false, island: first ? THEATRE : bets.called ? ARENA : HOME, film: false, planting: false, raised: false, veil: null, chapter: 0, duel: null, gala: null, guest: null, faces: {}, ...(first && { panel: { id: "face", n: 0 }, draft: { avatar: avatar(AVATAR), name: "" } }) });
    window.addEventListener("keydown", this.escape);
    this.stops = [app.subscribe(() => this.push()), this.subscribe(() => this.push()), nav.subscribe(() => this.push()), groups.subscribe(() => this.push()), bets.subscribe(() => { this.reward(); this.push(); })];
    this.reward();
    nav.celebrate((ids, quests) => this.celebrate(ids, quests));
    this.later("slow", () => this.arrive(false), 14_000);
    /* Construire les îles fige l'écran un instant : on laisse d'abord s'afficher celui d'attente */
    this.frame = requestAnimationFrame(() => this.later("build", () => this.build(first), 0));
  }

  private build(first: boolean): void {
    try {
      const world = mondeDe(settled(app.state.facts.progress));
      this.engine = new Ile(this.canvas.current!, this.view.current!, "Normal", {
        ile: this.state.island,
        monde: world.id,
        niveau: world.niveau,
        ...(first && { depart: 0.24 }),
        avatar: this.look,
        fanions: () => this.buttons(this.pennants),
        reperes: () => this.buttons(this.markers),
        versIle: (k) => this.goTo(k),
        versCarte: () => this.showMap(),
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
    if (app.state.phase === "ready" && !this.nobody) this.keepDraft();
    window.removeEventListener("keydown", this.escape);
    for (const stop of this.stops) stop();
    this.stops = [];
    cancelAnimationFrame(this.frame);
    for (const id of Object.values(this.timers)) clearTimeout(id);
    this.timers = {};
    this.toasts = [];
    this.parties = [];
    this.engine?.arreter();
    this.engine = null;
    this.sent = {};
    this.pictures.clear();
    this.next = null;
    nav.celebrate(null);
    this.state = { ...this.state, ...PLAIN, toast: -1, party: null, film: false, planting: false, veil: null, chapter: 0, duel: null, gala: null, guest: null };
    if (nav.state.busy) nav.set({ busy: false });
  }

  private later(name: Timer, run: () => void, ms: number): void {
    clearTimeout(this.timers[name]);
    this.timers[name] = setTimeout(run, ms);
  }

  private buttons({ current }: Ref): ArrayLike<HTMLElement> {
    return current ? current.getElementsByTagName("button") : [];
  }

  /** L'écran d'arrivée laisse la place à la plongée, puis aux fiches. */
  private arrive(plunge: boolean): void {
    if (!nav.state.arriving) return;
    clearTimeout(this.timers.slow);
    nav.set({ arriving: false });
    this.set({ traveling: plunge });
    this.later("route", () => {
      this.set({ traveling: false });
      if (this.state.island === ARENA) this.takePlace(!bets.called);
    }, plunge ? 2050 : 0);
    this.later("day", () => {
      const now = new Date();
      if (now.getHours() < 5) this.mark("lune");
      if (now.getMonth() === 0 && now.getDate() === 1) this.mark("feux");
    }, 4200);
  }

  /* ── Ce que l'île montre ── */
  /** Personne n'est encore dessiné. */
  get nobody(): boolean {
    return !app.state.facts.progress.avatar;
  }
  private get look(): Avatar {
    return this.state.guest ? avatar(this.state.guest.progress.look.avatar) : (this.state.draft?.avatar ?? app.state.facts.progress.avatar ?? avatar(AVATAR));
  }
  /** Le monde autour des îles : le sien, ou celui de l'ami chez qui on est. */
  world(): Palier {
    const { guest } = this.state;
    return mondeDe(guest ? (guest.progress.look.flags ?? 0) : settled(app.state.facts.progress));
  }
  /** Les objets gagnés, puis ceux qu'on voit sur lui et sur les îles. */
  things(): { owned: boolean[]; worn: boolean[] } {
    const { guest } = this.state;
    if (!guest) return { owned: ownedFlags(app.state.facts), worn: OBJETS.map((o) => app.state.facts.progress.worn.includes(o.id)) };
    const { achievements, look } = guest.progress;
    const has = new Set<string>([...achievements, ...look.trophies]);
    const on = new Set<string>(look.worn);
    return { owned: OBJETS.map((o) => has.has(o.id)), worn: OBJETS.map((o) => on.has(o.id)) };
  }
  /** Un présentoir par emplacement : un objet qu'il ne porte pas encore. Un secret ne s'y montre qu'une fois trouvé. */
  shelf(): number[] {
    const { owned, worn } = this.things();
    const { tries } = this.state;
    return Array.from({ length: CORPS }, (_, place) => {
      const list = PAR_LIEU[place]!.filter((o) => o.rare !== "Secret" || owned[o.n]);
      const on = list.findIndex((o) => worn[o.n] || tries.includes(o.n));
      return list[(on + 1) % list.length]?.n ?? -1;
    });
  }
  /** Un nid : 0 vide, 1 un œuf attend, 2 éclos. */
  nests(): number[] {
    const { hatched, unlocked } = app.state.facts.progress;
    return FAMILLES.map((_, i) => (hatched.includes(i) ? 2 : PAR_FAMILLE[i]!.every((q) => q.id in unlocked) ? 1 : 0));
  }

  private tell(subject: string, value: unknown, run: (engine: Ile) => void): void {
    const message = JSON.stringify(value);
    if (!this.engine || this.sent[subject] === message) return;
    this.sent[subject] = message;
    run(this.engine);
  }

  private push(): void {
    const s = this.state;
    const busy = s.film || s.planting || !!s.veil || !!s.chapter || !!s.duel || !!s.gala || !!s.party || !!s.draft;
    const island = s.map ? MAP : s.island;
    if (nav.state.busy !== busy || nav.state.island !== island) return nav.set({ busy, island });
    if (s.flat) this.lay();
    if (app.state.phase !== "ready") return;
    this.later("flow", () => this.flow(), 350);
    const { facts, view } = app.state;
    const { progress } = facts;
    const { guest } = s;
    const world = this.world();
    this.tell("world", world, (e) => e.changerMonde(world.id, world.niveau));
    this.tell("look", this.look, (e) => e.pio.refaire(this.look));
    this.tell("awake", isAwake(progress), (e) => e.reveiller(isAwake(progress)));
    const shown = s.raised ? progress.flags : settled(progress);
    const climb = guest ? { n: guest.progress.look.flags ?? 0, part: 0, cache: guest.progress.look.flags === null } : { n: shown, part: shown < progress.flags ? 1 : toNext(view.context.wealth, shown) };
    this.tell("climb", climb, (e) => e.montrer(climb));
    const { owned, worn } = this.things();
    const shelf = s.island === THEATRE && !guest && !s.draft ? this.shelf() : Array<number>(CORPS).fill(-1);
    this.tell("things", [owned, worn, shelf, s.tries], (e) => e.habiller(worn, owned, shelf, s.tries));
    const nests = this.nests();
    this.tell("nests", nests, (e) => e.eclore(nests));
    const board = guest ? { semaine: [], mois: [] } : { semaine: view.quests.week.map((q) => q.done), mois: view.quests.month.map((q) => q.done) };
    this.tell("quests", board, (e) => e.afficherQuetes(board));
    /* En s'habillant, il pose son chapeau : il faut bien voir ce qu'on essaie */
    const { bonnet, ...rest } = prizeOf(guest?.id ?? bets.me);
    const prize: Prize = bonnet && !s.draft && s.panel?.id !== "wardrobe" ? { ...rest, bonnet } : rest;
    this.tell("prize", prize, (e) => e.decorerPio(prize));
    if (!busy && !s.traveling && !nav.state.arriving) this.furnish();
    /* Son visage dans la barre : celui du moment, mais jamais avec un objet à l'essai */
    const mine = JSON.stringify([progress.avatar, progress.worn]);
    if (!this.engine || nav.state.arriving || guest || s.draft || s.tries.length || !progress.avatar || this.drawn.me === mine) return;
    this.later("face", () => {
      if (this.state.guest || this.state.draft || this.state.tries.length || !this.engine) return;
      this.drawn.me = mine;
      this.set({ faces: { ...this.state.faces, me: this.engine.preter({ look: lookOf(bets.me) }, (e) => e.portrait(128)) } });
    }, 600);
  }

  /** Dessine les visages des amis, un par un. */
  drawFaces(friends: Friend[]): void {
    const next = friends.find((f) => this.drawn[f.id] !== JSON.stringify(f.progress.look));
    if (!next || !this.engine) return;
    this.later("faces", () => {
      if (!this.engine || this.state.guest || this.state.duel || this.state.gala) return;
      this.drawn[next.id] = JSON.stringify(next.progress.look);
      const face = this.engine.preter({ look: lookOf(next.id) }, (e) => e.portrait(128));
      this.set({ faces: { ...this.state.faces, [next.id]: face } });
      this.drawFaces(friends);
    }, 90);
  }

  /** Sans 3D : les étiquettes en grille, sous le ciel. */
  private lay(): void {
    const { map } = this.state;
    const wide = window.innerWidth > 1080;
    const place = (list: ArrayLike<HTMLElement>, shown: boolean): void => {
      for (let i = 0; i < list.length; i++) Object.assign(list[i]!.style, { transform: `translate(${wide ? 430 + (i % 2) * 260 : 18 + (i % 2) * 175}px, ${(wide ? 130 : 260) + (i >> 1) * (wide ? 84 : 58)}px)`, visibility: shown ? "visible" : "hidden", opacity: "1" });
    };
    queueMicrotask(() => {
      place(this.buttons(this.pennants), map);
      place(this.buttons(this.markers), !map);
    });
  }

  /* ── Voyages ── */
  /** Rien ne se touche pendant un film, une fête, un changement de décor ou de chapitre. */
  private get locked(): boolean {
    const { film, planting, veil, chapter, duel, gala } = this.state;
    return film || planting || !!veil || !!chapter || !!duel || !!gala || this.nobody;
  }

  showMap(): void {
    if (this.state.map || this.locked || this.state.guest) return;
    this.keepDraft();
    clearTimeout(this.timers.route);
    this.set({ ...PLAIN, map: true, traveling: false });
    this.engine?.aller(MAP);
  }

  /** Va sur une île. `then` : ce qu'on y fait une fois arrivé. */
  goTo(island: number, then?: () => void): void {
    const s = this.state;
    if (this.locked || s.guest) return;
    this.keepDraft();
    const near = !s.map && s.island === island;
    const arrived = (): void => {
      this.set({ traveling: false });
      if (island === ARENA && !near) this.takePlace(!then && !bets.called);
      then?.();
    };
    this.set({ ...PLAIN, map: false, island, traveling: !near && !calme() && !!this.engine });
    if (near) this.engine?.regarder(null);
    else this.engine?.aller(island);
    clearTimeout(this.timers.route);
    if (!this.state.traveling) arrived();
    else this.later("route", arrived, s.map && s.island === island ? 900 : 2900);
  }

  /* ── Toucher l'île ── */
  touch(spot: string): void {
    const s = this.state;
    if (s.map || s.traveling || s.draft || this.locked) return;
    const now = Date.now();
    if (now - this.touchedAt < 350) return void (this.touchedAt = now);
    this.touchedAt = now;
    const n = Number(spot.replace(/^[ds]/, ""));
    if (spot === "navette") return s.guest ? this.visit(null) : this.showMap();
    if (spot === "pio") return !s.guest && (s.island === HOME || s.island === ARENA) ? this.chat() : this.open("me");
    if (/^d\d+$/.test(spot)) return this.open("flag", n, spot);
    if (s.guest) return;
    if (spot.startsWith("ami-")) return this.touchFriend(spot.slice(4));
    if (s.island === HOME) {
      if (spot === "journal") return this.openBook(spot);
      if (spot === "maison") this.open("house", 0, spot);
      if (spot === "quetes") this.open("quests", 0, spot);
      if (spot === "camp") this.open("camp", 0, spot);
    } else if (s.island === THEATRE) {
      const thing = Number.isInteger(n) ? this.shelf()[n]! : -1;
      if (s.panel?.id !== "wardrobe") this.open("wardrobe");
      if (thing < 0) return;
      this.set({ slot: n });
      this.pick(thing);
    } else if (s.island === ARENA) this.touchArena(spot);
    else if (spot.startsWith("s")) this.open("medal", n);
    else if (n < FAMILLES.length) this.open("family", n, spot);
    else this.touchVolcano(spot);
  }

  /** Ouvre une fiche. `spot` : l'objet dont la caméra s'approche, et `tightness` de combien. */
  open(id: PanelId, n = 0, spot?: string, tightness?: number): void {
    this.set({ panel: { id, n }, draft: id === "face" ? { avatar: this.look, name: app.state.facts.progress.name } : null, tries: id === "wardrobe" ? this.state.tries : [] });
    if (id === "face") this.engine?.regarder(0.24);
    else if (id === "wardrobe") this.engine?.regarder(0.36);
    else if (spot) this.engine?.approcher(spot, tightness);
  }
  /** La même fiche, ouverte depuis une autre île. */
  openAtTheatre(id: "face" | "wardrobe"): void {
    this.goTo(THEATRE, () => this.open(id));
  }

  close(): void {
    this.set({ panel: null, tries: [] });
    this.engine?.regarder(null);
  }

  /** Un toucher dans le vide ferme la fiche. Devant son personnage, le doigt glisse souvent, et un défi s'écrit : rien ne se ferme. */
  private touchNothing(): void {
    const { traveling, map, panel, draft } = this.state;
    if (traveling || map || this.locked || draft || panel?.id === "wardrobe" || panel?.id === "newBet" || panel?.id === "again") return;
    this.close();
  }

  private escape = (e: KeyboardEvent): void => {
    const { film, chapter, duel, gala, panel, draft, book, groups, owing } = this.state;
    if (e.key !== "Escape" || nav.state.dialog || book || groups || owing) return;
    if (duel) this.endFight();
    else if (gala) this.endGala();
    else if (film) this.skipFilm();
    else if (chapter) this.endChapter();
    else if (draft && !this.nobody) this.keep();
    else if (panel && !draft) this.close();
  };

  /** La place prise par une fiche, à droite ou en bas : l'île se décale pour rester visible. */
  footprint(right: number, bottom: number): void {
    this.engine?.caler(right, bottom);
  }

  /** On a trouvé comment marcher : l'astuce ne sert plus. */
  walked(): void {
    this.mark("marche");
  }

  /* ── Journal ── */
  openBook(spot?: string, book: "notes" | "slate" = "notes"): void {
    this.set({ panel: null, book });
    if (spot) this.engine?.approcher(spot);
    this.engine?.feuilleter();
  }
  closeBook(): void {
    this.set({ book: "" });
    this.engine?.regarder(null);
  }

  /* ── Le personnage ── */
  drawing(change: Partial<NonNullable<UiState["draft"]>>): void {
    const { draft } = this.state;
    if (draft) this.set({ draft: { ...draft, ...change } });
  }

  private keepDraft(): void {
    const { draft } = this.state;
    if (!draft) return;
    app.commit((f) => ({ ...f, progress: { ...f.progress, avatar: draft.avatar, name: cleanName(draft.name).trim() || NAMELESS, ...(!f.progress.avatar && { cheered: f.progress.flags }) } }));
  }

  /** Le personnage est prêt. La première fois, il part découvrir son île. */
  keep(): void {
    const first = this.nobody;
    this.keepDraft();
    this.set({ draft: null });
    if (first) this.goTo(HOME);
    else this.close();
  }

  /** Un objet touché : il le met. Pas encore gagné, il l'essaie. */
  pick(n: number): void {
    const { id, lieu } = OBJETS[n]!;
    const { tries } = this.state;
    const { unlocked, worn } = app.state.facts.progress;
    const others = tries.filter((x) => OBJETS[x]!.lieu !== lieu);
    if (tries.includes(n)) return this.set({ tries: others });
    if (!(id in unlocked)) return this.set({ tries: [...others, n] });
    this.set({ tries: others });
    /* Il le portait déjà, sous celui qu'il essayait */
    if (others.length === tries.length || !worn.includes(id)) this.wear(n);
  }

  /** Met un objet gagné, ou le retire. Un seul par emplacement du corps ; les décors, eux, se posent tous. */
  wear(n: number): void {
    const { id, lieu } = OBJETS[n]!;
    if (!(id in app.state.facts.progress.unlocked)) return;
    app.commit((f) => {
      const { worn } = f.progress;
      const on = !worn.includes(id);
      const others = worn.filter((w) => w !== id && !(on && lieu < CORPS && OBJETS[PAR_ID[w]!]!.lieu === lieu));
      return { ...f, progress: { ...f.progress, worn: on ? [...others, id] : others } };
    });
  }

  /** Garde ce qu'il porte sous un nom. Les décors des îles n'en font pas partie. */
  keepOutfit(): void {
    app.commit((f) => {
      const { outfits, worn } = f.progress;
      const taken = outfits.map((o) => Number(/\d+$/.exec(o.name)?.[0] ?? 0));
      return { ...f, progress: { ...f.progress, outfits: [...outfits, { name: `Tenue ${Math.max(0, ...taken) + 1}`, ids: worn.filter((id) => OBJETS[PAR_ID[id]!]!.lieu < CORPS) }] } };
    });
  }
  putOn(ids: string[]): void {
    this.set({ tries: [] });
    app.commit((f) => ({ ...f, progress: { ...f.progress, worn: [...f.progress.worn.filter((id) => OBJETS[PAR_ID[id]!]!.lieu >= CORPS), ...ids.filter((id) => id in f.progress.unlocked)] } }));
  }
  dropOutfit(name: string): void {
    app.commit((f) => ({ ...f, progress: { ...f.progress, outfits: f.progress.outfits.filter((o) => o.name !== name) } }));
  }

  /* ── Les amis ── */
  /** Chez un ami, ou de retour chez soi avec null. */
  visit(guest: Friend | null): void {
    if (this.locked) return;
    /* La montagne de l'ami est sur l'Accueil : on y va d'abord */
    if (guest && this.state.island !== HOME) return this.goTo(HOME, () => this.visit(guest));
    this.set({ ...PLAIN });
    const to = mondeDe(guest ? (guest.progress.look.flags ?? 0) : settled(app.state.facts.progress));
    this.curtain(to, () => {
      this.set({ guest });
      this.engine?.regarder(null);
    });
  }

  /* ── L'Arène ── */
  /** Le groupe de l'Arène, et sa ceinture. */
  arena(): { group: Group | null; belt: Belt | null } {
    const belts = bets.state.slate?.belts ?? [];
    const group = arenaGroup(groups.state.list, belts, bets.me, this.state.group);
    return { group, belt: belts.find((b) => b.group === group?.id) ?? null };
  }
  /** Les défis qui se jouent ici, les plus pressés d'abord. */
  fights(): Bet[] {
    const { group } = this.arena();
    return inOrder((bets.state.slate?.bets ?? []).filter((b) => isLive(b) && isHere(b, group, bets.me)), bets.me, app.state.view.ledger.today);
  }
  /** Le combat sur le ring : le mien s'il y en a un, sinon celui de deux amis. */
  onRing(): Bet | null {
    const on = this.fights().filter((b) => b.state !== "sent");
    return on.find((b) => plays(b, bets.me)) ?? on[0] ?? null;
  }
  /** La ceinture que ce défi met en jeu. */
  titleOf(b: Bet): Belt | null {
    return titleBetween(b.from.id, b.to.id, bets.state.slate?.belts ?? [], groups.state.list ?? []).held;
  }

  /** Une image pour le moteur. Pas encore chargée : elle arrivera au prochain passage. */
  private picture(src: string | undefined): HTMLImageElement | undefined {
    if (!src) return undefined;
    const known = this.pictures.get(src);
    if (known) return known.naturalWidth ? known : undefined;
    const img = new Image();
    this.pictures.set(src, img);
    img.onload = () => this.push();
    img.src = src;
    return undefined;
  }

  /** Les gradins, le ring, la statue et le tableau de l'Arène, et ceux qui s'assoient autour du feu de l'Accueil. */
  private furnish(): void {
    const { slate, error } = bets.state;
    const { list } = groups.state;
    const { me } = bets;
    if (me && !(slate && list) && !error && !groups.state.error) return;
    const { group, belt } = this.arena();
    const ring = this.onRing();
    /* Ceux dont l'Arène a besoin gardent leur place, même dans un grand groupe */
    const star = new Set([ring?.from.id, ring?.to.id, belt?.holder.id, belt?.victim]);
    const everyone = [...new Map((list ?? []).flatMap((g) => g.members).map((m) => [m.id, m])).values()].filter((m) => m.id !== me);
    const here = everyone.filter((m) => star.has(m.id) || group?.members.some((g) => g.id === m.id)).sort((a, b) => a.joinedAt - b.joinedAt);
    const seated = here.length > SEATS ? [...here.filter((m) => star.has(m.id)), ...here.filter((m) => !star.has(m.id))].slice(0, SEATS) : here;
    const seat = (m: GroupMember): Seated => ({ id: m.id, look: lookOf(m.id), ...prizeOf(m.id, belt ? [belt] : []) });
    const [left, right] = ring ? (plays(ring, me) ? [me, rivalOf(ring, me).id] : [ring.from.id, ring.to.id]) : [];
    const present = (id: string): boolean => id === me || seated.some((m) => m.id === id);
    const side = (p: Player) => ({ nom: p.id === me ? "Toi" : p.pseudo, img: this.picture(this.state.faces[p.id === me ? "me" : p.id]) });
    const stake = (b: Pick<Bet, "stake">): string => stakeText(b.stake).replace(/^une? /, "");
    const days = belt ? reignDays(belt, Date.now()) : 0;
    const look: Look | null = belt && lookOf(belt.holder.id);
    const [couleur, sombre] = look ? colorsOf(look) : ["", ""];
    const arena = {
      champion: belt && look && { nom: belt.holder.pseudo, dit: days ? `depuis ${plural(days, "jour")}` : "depuis aujourd'hui", look, photo: (belt.photo && this.picture(api.photoUrl(belt.group, belt.photo))) || null, couleur, sombre },
      amis: seated.map(seat),
      duel: left !== undefined && right !== undefined && present(left) && present(right) ? ([left, right] as [string, string]) : null,
      paris: [
        ...this.fights().map((b) => ({ a: side(b.from), b: side(b.to), mise: stake(b), titre: !!this.titleOf(b) })),
        ...(slate?.polls ?? []).filter((p) => p.group === group?.id && p.state === "on").map((p) => ({ a: { nom: "Oui" }, b: { nom: "Non" }, mise: stake(p), titre: false })),
      ],
    };
    const rank = (m: GroupMember): number => (m.id === belt?.holder.id ? 2000 : m.id === belt?.victim ? 1000 : (m.progress?.level ?? 1));
    const fire = this.state.guest ? [] : everyone.filter((m) => m.progress?.look).sort((a, b) => rank(b) - rank(a)).slice(0, AROUND_FIRE).map(seat);
    /* Le moteur les installe un par un : d'abord ceux qu'on a sous les yeux */
    const gather = (): void => this.tell("fire", fire, (e) => e.veillee(fire));
    if (this.state.island !== ARENA) gather();
    this.tell("arena", [arena, arena.champion?.photo?.src, arena.paris.map(({ a, b }) => ["img" in a && !!a.img, "img" in b && !!b.img])], (e) => e.garnir(arena));
    gather();
    if (this.state.island === ARENA && !this.state.map) this.drawFaces(here.filter((m): m is Friend => !!m.progress?.look));
  }

  /** Sur le ring si c'est son combat, sinon juste devant. */
  private takePlace(speak = true): void {
    const ring = this.onRing();
    if (ring && plays(ring, bets.me)) {
      if (this.engine) this.engine.auRing = true;
    } else this.engine?.partir(...RINGSIDE, null);
    if (speak) this.speak("arrive");
  }
  private atArena(run: () => void): void {
    const { island, map, traveling } = this.state;
    if (island === ARENA && !map && !traveling) run();
    else this.goTo(ARENA, run);
  }

  private touchArena(spot: string): void {
    const ring = this.onRing();
    if (spot === "statue") this.open("statue", 0, spot, 0.4);
    else if (spot === "tableau") this.openBoard();
    else if (spot === "ring" && ring) this.openBet(ring.id);
    else if (spot === "gong") {
      this.engine?.sonner();
      this.later("gong", () => { if (!this.locked && this.state.island === ARENA && !this.state.traveling) this.newBet(); }, this.engine ? 450 : 0);
    } else this.newBet();
  }
  /** Un ami au coin du feu mène à son île. Dans les gradins, à votre histoire. */
  private touchFriend(id: string): void {
    const friend = groups.state.list?.flatMap((g) => g.members).find((m) => m.id === id);
    if (this.state.island === HOME && friend?.progress?.look) return this.visit(friend as Friend);
    this.set({ panel: { id: "friend", n: 0, who: id } });
    this.engine?.approcher(`ami-${id}`, 0.3);
  }

  openBoard(): void {
    this.atArena(() => this.open("board", 0, "tableau"));
  }
  openStatue(): void {
    this.atArena(() => this.open("statue", 0, "statue", 0.4));
  }
  /** La fiche d'un défi. `back` : on vient du tableau, la croix y ramène. */
  openBet(bet: string, back = false): void {
    this.atArena(() => {
      this.set({ panel: { id: "bet", n: back ? 1 : 0, bet } });
      if (this.onRing()?.id === bet) this.engine?.approcher("ring", 0.42);
      else this.engine?.approcher("tableau");
    });
  }
  /** La question posée à tout le groupe. */
  openPoll(bet: string, back = false): void {
    this.atArena(() => {
      this.set({ panel: { id: "poll", n: back ? 1 : 0, bet } });
      this.engine?.approcher("tableau");
    });
  }
  /** Écrire un défi : tout neuf, contre quelqu'un, ou d'après un autre. */
  newBet(from: Pick<Panel, "bet" | "who" | "text" | "until"> = {}): void {
    this.atArena(() => {
      this.set({ panel: { id: "newBet", n: 0, ...from } });
      this.engine?.approcher("gong");
    });
  }
  /** La revanche d'un défi fini. */
  rematch(bet: string): void {
    this.atArena(() => {
      this.set({ panel: { id: "again", n: 0, bet } });
      this.engine?.approcher("ring", 0.5);
    });
  }

  /** Les quatre chapeaux, essayés sur celui qui va en porter un. */
  drawHats(id: string): void {
    this.set({ hats: {} });
    this.later("hats", () => {
      if (this.state.panel?.id !== "statue" || !this.engine) return;
      const look = lookOf(id);
      this.set({ hats: Object.fromEntries(HATS.map((h) => [h, this.engine!.preter({ look, bonnet: h }, (e) => e.portrait(120, true))])) });
    }, 80);
  }

  /** Ce que la vie de l'Arène fait gagner. */
  private reward(): void {
    const { slate } = bets.state;
    if (slate && app.state.phase === "ready") for (const id of winsOf(slate, bets.me)) this.mark(id);
  }

  /* ── Pio parle ── */
  private lines(mood: Mood): string[] {
    const { slate } = bets.state;
    const { me } = bets;
    const { facts, view } = app.state;
    const names = new Map((groups.state.list ?? []).flatMap((g) => g.members).filter((m) => m.id !== me).map((m) => [m.id, m.pseudo]));
    const { belt } = this.arena();
    return linesFor(mood, { me, friends: [...names.values()], belt, belts: slate?.belts ?? [], victim: names.get(belt?.victim ?? "") ?? "", fight: this.onRing(), call: slate?.bets.find((b) => b.state === "sent" && b.to.id === me) ?? null, debts: slate?.debts ?? [], now: Date.now(), advice: says(facts, view.ledger) });
  }
  private speak(mood: Mood): void {
    this.greeted = true;
    this.say(this.lines(mood), 0);
  }
  /** On le touche : il en dit une autre. */
  chat(): void {
    const { talk, island } = this.state;
    const lines = talk?.lines ?? this.lines(island === ARENA ? "arrive" : "home");
    this.say(lines, talk ? (talk.i + 1) % lines.length : Math.floor(Math.random() * lines.length));
    if (this.engine && !this.engine.surRing) this.engine.sauter(0.4, 2.7);
  }
  private say(lines: string[], i: number): void {
    const line = lines[i];
    if (!line) return;
    this.greeted = true;
    this.set({ talk: { lines, i } });
    this.later("talk", () => this.set({ talk: null }), 3200 + line.length * 55);
  }
  /** Où pointe sa bulle, en pixels dans la vue. null : sans 3D, elle reste en bas. */
  head(): { x: number; y: number; aside: boolean } | null {
    return this.engine ? { ...this.engine.tete(), aside: this.engine.surRing } : null;
  }

  /* ── Les défis, en films ── */
  /** Le film d'un défi, puis la suite. Le champion a droit à son entrée. Sans 3D ou sans animations, la suite seulement. */
  fight(bet: Bet, scene: Scene, again = false): void {
    bets.see(bet.id);
    if (calme() || !this.engine) return this.afterFight(bet, scene, again);
    const belt = scene === "on" && !again ? this.titleOf(bet) : null;
    const days = belt ? reignDays(belt, Date.now()) : 0;
    if (belt) this.honour("entree", belt.holder, days ? `${plural(days, "jour")} de règne` : "Première défense", () => this.duel(bet, scene, again));
    else this.duel(bet, scene, again);
  }
  private duel(bet: Bet, scene: Scene, again: boolean): void {
    const { me } = bets;
    const left = plays(bet, me) && bet.to.id === me ? bet.to : bet.from;
    const right = rivalOf(bet, left.id);
    this.engine?.regarder(null);
    this.set({ panel: null, talk: null, duel: { bet, scene, fighters: null, title: scene !== "won" && !!this.titleOf(bet), again } });
    /* L'un après l'autre : le titre reste fluide pendant qu'ils prennent la pose */
    this.later("duel", () => {
      const one = this.pose(left, -1, bet, scene);
      this.later("duel", () => {
        const two = this.pose(right, 1, bet, scene);
        const { duel } = this.state;
        if (duel?.bet.id === bet.id) this.set({ duel: { ...duel, fighters: [one, two] } });
      }, 120);
    }, 260);
  }
  /** Une personne en position de combat, avec ce qu'elle porte. La ceinture est encore à celui qui va la perdre. */
  private pose(who: Player, side: -1 | 1, bet: Bet, scene: Scene): Fighter {
    const { ceinture = false, bonnet } = prizeOf(who.id);
    const belted = scene === "won" && bet.crown ? bet.crown === "taken" && loserOf(bet).id === who.id : ceinture;
    return this.engine!.preter({ look: lookOf(who.id), ceinture: belted, ...(bonnet && { bonnet }) }, (e) => {
      const shot = (pose: "garde" | "garde2" | "gagne" | "perd"): string => e.lutteur(pose, side, 540, 720, !!bonnet);
      return { ...who, face: e.portrait(128, !!bonnet), poses: { garde: shot("garde"), garde2: shot("garde2"), ...(scene === "won" && { end: shot(bet.winner === who.id ? "gagne" : "perd") }) } };
    });
  }
  endFight(): void {
    const { duel } = this.state;
    if (!duel) return;
    clearTimeout(this.timers.duel);
    this.set({ duel: null });
    this.afterFight(duel.bet, duel.scene, duel.again);
  }
  private afterFight(bet: Bet, scene: Scene, again: boolean): void {
    if (scene === "won") return bet.crown ? this.crown(bet, again) : this.conclude(bet, again);
    if (scene === "sent" || again) {
      this.openBet(bet.id);
      if (!again && bet.from.id === bets.me) this.speak("sent");
      return;
    }
    /* Accepté : le combat l'attend, à lui d'y monter */
    this.atArena(() => this.takePlace());
  }
  /** La ceinture change de mains. */
  crown(bet: Bet, again = false): void {
    bets.see(bet.id);
    const who = crownedBy(bet);
    const then = (): void => this.conclude(bet, again);
    if (!who || calme() || !this.engine) return then();
    const loser = loserOf(bet);
    this.honour("sacre", who, bet.crown === "dodged" ? "Deux défis refusés de suite" : bet.crown === "first" ? "La ceinture a un maître" : loser.id === bets.me ? "Tu rends la ceinture" : `${loser.pseudo} rend la ceinture`, then);
  }
  /** La fiche du défi, ou sa propre statue quand on vient de prendre la ceinture. */
  private conclude(bet: Bet, again: boolean): void {
    const { me } = bets;
    const won = crownedBy(bet)?.id === me;
    const crowned = won && !again && !!bets.state.slate?.belts.some((b) => b.holder.id === me);
    if (crowned) this.openStatue();
    else this.openBet(bet.id);
    if (!again && plays(bet, me)) this.speak(won ? "crowned" : bet.crown && bet.crown !== "first" ? "dethroned" : bet.winner !== me ? "lost" : bet.erased ? "erased" : "won");
  }

  private honour(kind: Gala["kind"], who: Player, line: string, then: () => void): void {
    const look = lookOf(who.id);
    const belt = bets.state.slate?.belts.find((b) => b.holder.id === who.id && b.photo);
    const body = this.engine!.preter({ look, ceinture: kind === "entree" }, (e) => e.lutteur("gagne", 1, 600, 800));
    this.engine!.regarder(null);
    this.next = then;
    this.set({ panel: null, talk: null, gala: { kind, who, line, body, photo: belt?.photo ? api.photoUrl(belt.group, belt.photo) : null, colors: colorsOf(look) } });
  }
  endGala(): void {
    if (!this.state.gala) return;
    const { next } = this;
    this.next = null;
    this.set({ gala: null });
    next?.();
  }

  /** Un défi qui a bougé se montre une fois, en film ou par sa fiche. Une notification touchée mène à ce qui attend. */
  private tellBets(): boolean {
    const { slate } = bets.state;
    const { me } = bets;
    if (!slate || !me) return false;
    const { called } = bets;
    bets.called = false;
    const { today } = app.state.view.ledger;
    const first = inOrder(slate.bets, me, today).find((b) => (called ? awaits(b, me, today) : b.fresh));
    const scene = first?.fresh ? sceneOf(first, me) : null;
    if (first && scene) this.fight(first, scene);
    else if (first?.fresh && first.crown) this.crown(first);
    else if (first) this.openBet(first.id);
    else if (called) {
      const step = (wanted: string) => slate.polls.find((p) => pollStep(p, me, today) === wanted);
      const poll = step("say") ?? step("side");
      if (poll) this.openPoll(poll.id);
      else this.openBoard();
    }
    return !!first || called;
  }
  /** « Un défi t'attend » : on y va. */
  answerCall(): void {
    this.atArena(() => {
      bets.called = true;
      this.tellBets();
    });
  }

  /* ── Volcan ── */
  private touchVolcano(spot: string): void {
    if (isAwake(app.state.facts.progress)) {
      this.engine?.eruption(1.25);
      if (++this.eruptions >= 10) this.mark("volcan");
    }
    if (this.state.panel?.id !== "volcano") this.open("volcano", 0, spot);
  }
  hatch(family: number): void {
    if (this.nests()[family] !== 1) return;
    app.commit((f) => ({ ...f, progress: { ...f.progress, hatched: [...f.progress.hatched, family] } }));
    this.celebrateWith("L'œuf a éclos", `${FAMILLES[family]!.nom} : un bébé dinosaure de plus sur l'île`, 3400);
  }
  /** Le film de l'éruption. La première fois, c'est son réveil. */
  watch(): void {
    this.set({ panel: null });
    this.engine?.regarder(null);
    if (this.engine?.filmer("volcan")) this.set({ film: true });
    else this.wake();
  }
  skipFilm(): void {
    this.engine?.couperFilm();
  }
  private endFilm(): void {
    this.set({ film: false });
    this.wake();
  }
  private wake(): void {
    if ("boussole" in app.state.facts.progress.marks) return;
    this.mark("boussole");
    this.celebrateWith("Le volcan se réveille", `Ton objet : ${OBJETS[PAR_ID.boussole!]!.nom}`, 4600);
  }

  /* ── Les drapeaux ── */
  /** Change de monde derrière un voile : le nouveau décor a le temps d'être prêt. */
  private curtain(to: Palier, change: () => void, after?: () => void): void {
    this.set({ veil: to });
    const frames = (n: number, then: () => void): void => void (this.frame = requestAnimationFrame(() => (n ? frames(n - 1, then) : then())));
    this.later("veil", () => {
      change();
      frames(5, () => this.later("veil", () => {
        this.set({ veil: null });
        after?.();
      }, 350));
    }, 480);
  }

  /** Le drapeau suivant : la caméra s'approche, il se plante, puis le voile se lève sur un autre monde. Plusieurs d'un coup font une seule fête. */
  private plant(): void {
    const { flags } = app.state.facts.progress;
    const quick = calme() || !this.engine;
    this.set({ planting: true });
    this.engine?.approcher(`d${flags - 1}`, 0.42);
    const settle = (): void => {
      app.commit((f) => ({ ...f, progress: { ...f.progress, cheered: f.progress.flags } }));
      this.set({ raised: false });
    };
    const tell = (): void => {
      this.set({ planting: false });
      if (!this.turnPage()) this.open("world");
    };
    this.later("scene", () => {
      this.set({ raised: true });
      this.engine?.celebrer(flags - 1);
      this.later("scene", () => {
        this.engine?.regarder(null);
        this.curtain(mondeDe(flags), settle, tell);
      }, quick ? 0 : 2500);
    }, quick ? 0 : 900);
  }

  /* ── Les chapitres ── */
  /** Annonce le chapitre où on en est, une seule fois. */
  private turnPage(): boolean {
    const { progress } = app.state.facts;
    const chapter = stepOf(settled(progress));
    if (`chapitre:${chapter}` in progress.marks) return false;
    this.tellChapter(chapter);
    return true;
  }
  /** Son film : la caméra fait le tour de l'île pendant qu'il se raconte. */
  private tellChapter(chapter: number): void {
    this.engine?.regarder(null);
    this.engine?.filmer("chapitre");
    this.set({ panel: null, chapter });
  }
  /** Le même film, à la demande. */
  playChapter(chapter: number): void {
    this.goTo(HOME, () => this.tellChapter(chapter));
  }
  /** Il est lu : sa fiche prend la suite. */
  endChapter(): void {
    const { chapter } = this.state;
    if (!chapter) return;
    this.mark(`chapitre:${chapter}`);
    this.skipFilm();
    this.set({ chapter: 0 });
    this.open(chapter > CHAPTERS.length ? "world" : "chapter", chapter);
  }

  /* ── Fêtes ── */
  /** Une chose à la fois : le réveil du volcan, un drapeau, un chapitre, puis les fêtes en attente. */
  private flow(): void {
    const s = this.state;
    if (app.state.phase !== "ready" || nav.state.arriving || nav.state.dialog || s.traveling || s.book || s.groups || s.owing || s.guest || s.draft || this.locked) return;
    const { progress } = app.state.facts;
    if (bets.called && bets.state.slate && (s.map || s.island !== ARENA || s.panel) && s.panel?.id !== "newBet") return this.goTo(ARENA);
    const idle = !s.map && !s.panel && s.toast < 0 && !s.party;
    if (idle && s.island === VOLCAN && isAwake(progress) && !("boussole" in progress.marks)) return this.watch();
    if (idle && s.island === HOME && progress.flags > progress.cheered) return this.plant();
    /* Son visage est sur le chemin des chapitres : il se dessine d'abord */
    if (idle && s.island === HOME && (this.drawn.me || !this.engine) && this.turnPage()) return;
    if (idle && (s.island === HOME || s.island === ARENA) && this.tellBets()) return;
    if (idle && s.island === HOME && !this.greeted && (bets.state.slate || bets.state.error || !bets.me)) this.speak("home");
    if (s.toast < 0) this.nextToast();
    if (!s.party) this.nextParty();
  }

  /** Un geste ou un secret, retenu une fois pour toutes. */
  mark(id: string): void {
    if (id in app.state.facts.progress.marks) return;
    app.commit((f) => ({ ...f, progress: { ...f.progress, marks: { ...f.progress.marks, [id]: app.state.view.ledger.today } } }));
  }

  private celebrate(ids: string[], quests: string[]): void {
    const { unlocked } = app.state.facts.progress;
    for (const q of quests) {
      const what = q.split(":")[1]!;
      this.celebrateWith("Quête finie", `${questName(what)} : 60 points de plus`, 3400);
    }
    /* Un import peut en faire gagner vingt d'un coup : on en montre trois, et on compte le reste */
    const fresh = ids.filter((id) => id !== "boussole").map((id) => PAR_ID[id]!);
    const shown = fresh.length > 4 ? fresh.slice(0, 3) : fresh;
    this.toasts.push(...shown);
    if (fresh.length > shown.length) this.celebrateWith(`${plural(fresh.length, "succès", "succès")} d'un coup`, "Leurs objets t'attendent au théâtre", 4200);
    FAMILLES.forEach((f, i) => {
      const list = PAR_FAMILLE[i]!;
      if (list.every((q) => q.id in unlocked) && list.some((q) => ids.includes(q.id))) this.celebrateWith("Catégorie complète", `${f.nom} : un œuf t'attend sur l'île des succès`, 3800);
    });
  }

  private nextToast(): void {
    const toast = this.toasts.shift() ?? -1;
    if (toast === this.state.toast) return;
    this.set({ toast });
    /* À la fin, `flow` montre le suivant si rien d'autre n'occupe l'écran */
    if (toast >= 0) this.later("toast", () => this.set({ toast: -1 }), 3400);
  }

  private celebrateWith(title: string, text: string, ms: number): void {
    this.parties.push([title, text, ms]);
    this.later("flow", () => this.flow(), 60);
  }
  private nextParty(): void {
    const next = this.parties.shift();
    if (!next) return;
    this.set({ party: { title: next[0], text: next[1] } });
    this.later("party", () => this.set({ party: null }), next[2]);
  }
}

export const game = new Game();
export const useGame = (): UiState => useStore(game);

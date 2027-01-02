import type { WorldId } from "./mondes-liste.js";
import type { Avatar } from "./visages.js";

/** À quoi ressemble quelqu'un : son personnage, et les objets qu'il porte. */
export interface Look {
  avatar: Avatar;
  worn: readonly string[];
}
/** Ce que l'Arène ajoute à quelqu'un : la ceinture du champion, ou un chapeau de la honte (`figures.js`). */
export interface Prize {
  ceinture?: boolean;
  bonnet?: string;
}
/** Un ami assis dans les gradins ou autour du feu. */
export type Seated = Prize & { id: string; look: Look };
interface Side {
  nom: string;
  img?: HTMLImageElement | undefined;
}
/** Ce que l'Arène montre. Seul ce qui change est refait. */
export interface Arena {
  champion: { nom: string; dit: string; look: Look; photo: HTMLImageElement | null; couleur: string; sombre: string } | null;
  amis: Seated[];
  /** Les deux adversaires sur le ring. « moi » : le personnage y monte lui-même */
  duel: [string, string] | null;
  /** `titre` : la ceinture est en jeu */
  paris: { a: Side; b: Side; mise: string; titre: boolean }[];
}

/** Ce que le moteur demande à la page. */
export interface Port {
  ile: number;
  /** Le décor autour des îles, et son niveau de 0 à 2 */
  monde: WorldId;
  niveau: number;
  /** Ouvre la scène tout près du personnage. Même réglage que `regarder` ; absent : vue large */
  depart?: number;
  avatar?: Avatar;
  fanions: () => ArrayLike<HTMLElement>;
  reperes: () => ArrayLike<HTMLElement>;
  versIle: (island: number) => void;
  versCarte: () => void;
  secret: (id: string) => void;
  /** Un objet de l'île vient d'être touché : « 0 », « maison », « pio »… */
  toucher: (spot: string) => void;
  /** Un toucher dans le vide */
  vide: () => void;
  /** Le personnage est parti à pied vers un endroit choisi au sol */
  finFilm: () => void;
  /** La première image est peinte. `plunge` : la caméra plonge vers l'île */
  pret: (plunge: boolean) => void;
}

export class Ile {
  constructor(canvas: HTMLCanvasElement, view: HTMLElement, effects: "Doux" | "Normal" | "Max", port: Port);
  readonly pio: { refaire(look: Avatar): void };
  /** La montagne. `n` : drapeaux plantés ; `part` : avancée vers le suivant, de 0 à 1 ; `cache` : aucun drapeau montré */
  montrer(steps: { n: number; part: number; cache?: boolean }): void;
  /** Des confettis au-dessus d'un drapeau, du premier (0) au dernier (14) */
  celebrer(flag: number): void;
  /** Le panneau des quêtes : des cases cochées ou non */
  afficherQuetes(quests: { semaine: boolean[]; mois: boolean[] }): void;
  /** `trying` : un objet, ou plusieurs, montrés avant d'être gagnés */
  habiller(worn: boolean[], owned: boolean[], shelf: number[], trying: number | number[]): void;
  eclore(nests: number[]): void;
  aller(island: number): void;
  imager(quality: number): void;
  /** Rapproche la caméra d'un objet, et la fait suivre. null : revenir */
  approcher(spot: string | null, tightness?: number): void;
  /** La caméra à hauteur de visage. 0,24 : de près ; 0,36 : en pied ; null : elle remonte */
  regarder(tightness: number | null): void;
  /** L'Arène : la statue, les gradins, le ring et le tableau des paris */
  garnir(arena: Arena): void;
  /** Ceux qui s'assoient autour du feu de l'Accueil, trois au plus */
  veillee(friends: Seated[]): void;
  /** Ce que le personnage porte en plus de sa tenue, tant que ça dure */
  decorerPio(prize: Prize): void;
  /** Il prête son corps à quelqu'un le temps de quelques images, puis redevient lui-même */
  preter<T>(someone: Prize & { look: Look }, shoot: (engine: Ile) => T): T;
  sonner(): void;
  /** Monte sur le ring dès qu'un combat l'y attend */
  auRing: boolean;
  /** Il est sur le ring : sa bulle se décale */
  readonly surRing: boolean;
  partir(x: number, z: number, then: null): void;
  sauter(height: number, speed: number): void;
  /** Où est sa tête à l'écran, en pixels dans la vue */
  tete(): { x: number; y: number };
  /** Son visage, en image carrée à fond transparent. `high` : avec de la place pour un chapeau */
  portrait(size?: number, high?: boolean): string;
  /** Le personnage en pied, dans une pose de jeu de combat. `side` : -1 à gauche, tourné vers la droite ; 1 à droite */
  lutteur(pose: "garde" | "garde2" | "gagne" | "perd", side: -1 | 1, width: number, height: number, high?: boolean): string;
  changerMonde(world: WorldId, level: number): void;
  /** Le volcan dort jusqu'au quinzième succès */
  reveiller(awake: boolean, instantly?: boolean): void;
  /** Place prise par un panneau, en pixels */
  caler(right: number, bottom: number): void;
  /** Un film : l'éruption, ou le tour de l'île qui ouvre un chapitre. false s'il ne peut pas être joué */
  filmer(film: "volcan" | "chapitre"): boolean;
  couperFilm(): void;
  feuilleter(): void;
  eruption(strength: number): void;
  arreter(): void;
}

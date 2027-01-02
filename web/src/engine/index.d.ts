import type { WorldId } from "./mondes-liste.js";
import type { Avatar } from "./visages.js";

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
  /** Le temps qu'il fait : orage, et de combien d'années l'île Simulation regarde devant elle */
  regler(weather: { orage?: boolean; futur?: number; annees?: number }): void;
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
  /** Son visage, en image carrée à fond transparent */
  portrait(size?: number): string;
  /** Le personnage en pied, dans une pose de jeu de combat. `side` : -1 à gauche, tourné vers la droite ; 1 à droite */
  lutteur(pose: "garde" | "garde2" | "gagne" | "perd", side: -1 | 1, width: number, height: number): string;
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

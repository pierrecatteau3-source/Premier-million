export { DESSINS, FAMILLES, METAUX, PAR_FAMILLE, PAR_ID, SECRETS, SUCCES, type Success } from "./succes.js";

export interface PillarLook {
  nom: string;
  cible: number;
  teinte: number;
  css: string;
}
export interface PillarIcon {
  plein: string;
  clair: string;
  trait: string;
}
export interface Thing {
  /** Même rang que le succès qui le fait gagner */
  n: number;
  id: string;
  nom: string;
  court: string;
  /** Emplacement : 0 à 7 sur Pio, 8 à 13 sur une île */
  lieu: number;
  ile: number;
  dit: string;
  rare: "Commun" | "Rare" | "Épique" | "Légendaire" | "Secret";
  m: number;
}

export const PILIERS: PillarLook[];
export const ICONES: PillarIcon[];
export const ILES: { nom: string }[];
export const ANALYSE: number;
export const VOLCAN: number;
export const AMARRES: [number, number][];
export const OBJETS: Thing[];
export const PAR_LIEU: Thing[][];
export const LIEUX: { nom: string; ile?: number }[];
/** Nombre d'emplacements sur Pio */
export const CORPS: number;
/** L'appareil demande moins de mouvements */
export const calme: () => boolean;

type Slot = { readonly current: HTMLElement | null };

/** Ce que le moteur demande à la page. */
export interface Port {
  ile: number;
  fanions: () => ArrayLike<HTMLElement>;
  reperes: () => ArrayLike<HTMLElement>;
  versIle: (island: number) => void;
  versCarte: () => void;
  trouve: () => boolean;
  secret: (id: string) => void;
  /** Un objet de l'île vient d'être touché : « 0 », « maison », « pio »… */
  toucher: (spot: string) => void;
  /** Un toucher dans le vide */
  vide: () => void;
  finFilm: () => void;
  /** La première image est peinte. `plunge` : la caméra plonge vers l'île */
  pret: (plunge: boolean) => void;
}

export class Ile {
  constructor(canvas: HTMLCanvasElement, view: HTMLElement, labels: Slot[], effects: "Doux" | "Normal" | "Max", cloud: HTMLElement | null, port: Port);
  vitesse: number;
  /** L'élément choisi sur chaque île */
  choixI: number[];
  regler(values: number[], total: number, storm: boolean, before: number[] | null, helmet: boolean, future: number): void;
  /** Les parts réelles des quatre piliers, de 0 à 1, peintes sur la pancarte de l'île Analyse */
  afficher(shares: number[]): void;
  montrer(steps: { passee: boolean; part: number }, balloons: { p: number; taille: number; gain: number }[]): void;
  habiller(worn: boolean[], owned: boolean[], shelf: number[], trying: number): void;
  eclore(nests: number[]): void;
  choisir(pillar: number): void;
  viser2(marker: number): void;
  aller(island: number): void;
  imager(quality: number): void;
  dezoomer(): void;
  /** Rapproche la caméra d'un objet, et la fait suivre. null : revenir */
  approcher(spot: string | null, tightness?: number): void;
  /** Place prise par un panneau, en pixels */
  caler(right: number, bottom: number): void;
  montrerCible(spot: string): void;
  /** Fait briller plusieurs objets l'un après l'autre */
  visiter(spots: string[]): void;
  /** Îles encore dans la brume, et volcan visible ou non */
  voiler(closed: number[], volcano: boolean, instantly: boolean): void;
  /** Le film du volcan. false s'il ne peut pas être joué */
  filmer(): boolean;
  couperFilm(): void;
  feuilleter(): void;
  eruption(strength: number): void;
  gerbe(): void;
  arreter(): void;
}

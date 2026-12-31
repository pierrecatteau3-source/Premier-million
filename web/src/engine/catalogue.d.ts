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

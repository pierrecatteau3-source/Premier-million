export interface Success {
  /** Rang dans le catalogue, commun aux succès et aux objets */
  n: number;
  /** Famille */
  f: number;
  /** Métal : 0 bronze, 1 argent, 2 or, 3 diamant */
  m: number;
  id: string;
  nom: string;
  dit: string;
  cap?: number;
  gain?: number;
  /** Deux indices, pour les secrets */
  i?: [string, string];
}
export const SUCCES: Success[];
export const PAR_ID: Record<string, number>;
export const PAR_FAMILLE: Success[][];
export const FAMILLES: { nom: string; dit: string; ic: string }[];
export const DESSINS: Record<string, [string, string]>;
export const METAUX: [string, string, string, string];
export const SECRETS: number;

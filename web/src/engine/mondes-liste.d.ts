export type WorldId = "ciel" | "mer" | "oasis" | "banquise" | "lave" | "or";
export const MONDES: Record<WorldId, { id: WorldId; nom: string; teinte: number; etapes: string[]; navettes: [modele: string, nom: string][] }>;
/** Les cinq mondes, dans l'ordre où on les traverse. « or » vient après, tout seul */
export const ORDRE: WorldId[];
/** Combien de fois on fait le tour des cinq mondes */
export const NIVEAUX: number;
/** Le nombre de drapeaux sur la montagne */
export const DRAPEAUX: number;
export interface Palier { id: WorldId; niveau: number }
/** Le monde et son niveau (0 à 2) pour un nombre de drapeaux plantés */
export function mondeDe(planted: number): Palier;

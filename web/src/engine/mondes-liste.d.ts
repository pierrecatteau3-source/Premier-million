export type WorldId = "ciel" | "mer" | "oasis" | "banquise" | "lave";
export const MONDES: Record<WorldId, { id: WorldId; nom: string; navette: string; plat: boolean; teinte: number }>;
export const ORDRE: WorldId[];
/** Le nombre de drapeaux sur la montagne */
export const DRAPEAUX: number;
/** Le monde et son niveau (0 à 2) pour un nombre de drapeaux plantés */
export function mondeDe(planted: number): { id: WorldId; niveau: number };

/** Un personnage : le rang du choix dans chaque liste de CHOIX. */
export type Avatar = Record<string, number>;
export interface Choice {
  cle: string;
  nom: string;
  groupe: string;
  /** Des pastilles de couleur, ou des noms */
  couleurs?: string[];
  noms?: string[];
}
/** Les couleurs des sweats, dans l'ordre du choix « haut » */
export const TISSUS: string[];
export const CHOIX: Choice[];
export const AVATAR: Avatar;
/** Un personnage complet et sûr, même si la donnée est ancienne ou abîmée */
export const avatar: (look: unknown) => Avatar;
export const auHasard: () => Avatar;

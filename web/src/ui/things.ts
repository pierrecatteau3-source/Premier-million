import type { Facts } from "@/domain/types";
import { CORPS, LIEUX, OBJETS, SECRETS, SUCCES, VOLCAN } from "@/engine/catalogue";

export interface ThingState {
  owned: boolean;
  worn: boolean;
  secret: boolean;
  /** Un décor se pose sur une île ; le reste se porte */
  isDecor: boolean;
  short: string;
  name: string;
  state: string;
  look: "" | "terne" | "noire";
}

export function thingState(n: number, facts: Facts, trying: number): ThingState {
  const o = OBJETS[n]!;
  const owned = o.id in facts.progress.unlocked;
  const worn = facts.progress.worn.includes(o.id);
  const secret = SUCCES[n]!.f === SECRETS && !owned;
  const isDecor = o.lieu >= CORPS;
  const state = owned ? (worn ? (isDecor ? "Posé" : "Porté") : isDecor ? "À poser" : "À mettre") : trying === n ? "Aperçu" : secret ? "Secret" : "À gagner";
  return { owned, worn, secret, isDecor, short: secret ? "???" : o.court, name: secret ? "???" : o.nom, state, look: owned ? "" : secret ? "noire" : "terne" };
}

const WHERE = ["l'Accueil", "le Patrimoine", "l'Analyse", "le Théâtre", "les Réglages", "le volcan"];
export const whereName = (n: number): string => WHERE[OBJETS[n]!.ile]!;
export const placeName = (i: number, found: boolean): string => (LIEUX[i]!.ile === VOLCAN && !found ? "???" : LIEUX[i]!.nom);
export const RARITY = { Commun: "#d6c595", Rare: "#bcd6e4", Épique: "#f3b483", Légendaire: "#ffd76a", Secret: "#e3a8c4" } as const;

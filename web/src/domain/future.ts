import { pathTo, STORM_DROP, sum } from "./analysis";
import type { PerPillar } from "./types";

/** Le rendement d'un an supposé partout où l'on regarde devant soi, et l'écart entre un mauvais et un bon scénario. */
export const BASE_RATE = 0.06;
export const SPREAD = 0.025;
/** Ce que rapporte l'argent sorti après un krach. */
const SAFE = 0.02;
export const YEARS = [0, 5, 10, 20, 30];

/** D'où l'on part. L'argent de côté compte, mais on ne lui suppose aucun rendement. */
export interface Base {
  value: number;
  aside: number;
  saving: number;
}

/** Le total dans `years` années, avec la même épargne chaque mois. */
export function grow({ value, aside, saving }: Base, years: number, rate = BASE_RATE): number {
  let v = value;
  for (let m = 0; m < years * 12; m++) v = v * (1 + rate / 12) + saving;
  return v + aside;
}

/** Combien de mois avant d'atteindre un total. null : pas en 50 ans. */
export const monthsUntil = (goal: number, { value, aside, saving }: Base, rate = BASE_RATE): number | null => pathTo(goal - aside, value, saving, rate).months;

export const afterStorm = (pillars: PerPillar): number => sum(pillars.map((v, i) => v * (1 - STORM_DROP[i]!)));

export interface Way {
  id: "sell" | "wait" | "keep";
  /** Mois pour retrouver ce qu'on avait avant le krach. null : pas en 50 ans */
  months: number | null;
}

/** Après un krach, trois façons de réagir. Sans épargne, continuer de verser revient à attendre : il n'en reste que deux. */
export function recovery(pillars: PerPillar, saving: number): Way[] {
  const before = sum(pillars);
  const base = { value: afterStorm(pillars), aside: 0, saving: 0 };
  return [
    { id: "sell", months: monthsUntil(before, base, SAFE) },
    { id: "wait", months: monthsUntil(before, base) },
    ...(saving > 0 ? [{ id: "keep" as const, months: monthsUntil(before, { ...base, saving }) }] : []),
  ];
}

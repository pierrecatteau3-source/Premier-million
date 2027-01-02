import { STORM_DROP, sum, weights } from "./analysis";
import type { PerPillar } from "./types";

/**
 * Le rendement d'un an supposé pour chaque pilier, et l'écart entre un mauvais et un bon scénario.
 * Ordre : actions, crypto, immobilier, stable. La crypto n'a pas assez de passé : on ne lui suppose pas mieux qu'aux actions.
 */
export const RATES: PerPillar = [0.07, 0.07, 0.04, 0.025];
const SPREADS: PerPillar = [0.025, 0.05, 0.015, 0.01];
/** Tant que rien n'est placé. */
export const BASE_RATE = 0.06;
const BASE_SPREAD = 0.025;
/** La hausse des prix visée par la Banque centrale européenne. */
export const INFLATION = 0.02;
/** Ce que rapporte l'argent sorti après un krach. */
const SAFE = 0.02;
export const YEARS = [0, 5, 10, 20, 30];
/** En mois. Plus loin que 50 ans, une date ne veut plus rien dire. */
const LONGEST = 600;

const mixed = (pillars: PerPillar, each: PerPillar, empty: number): number => (sum(pillars) > 0 ? sum(weights(pillars).map((w, i) => w * each[i]!)) : empty);
/** Ce que rapporte par an une répartition, à peu près. Le même chiffre sert partout où l'on regarde devant soi. */
export const rateOf = (pillars: PerPillar): number => mixed(pillars, RATES, BASE_RATE);
const spreadOf = (pillars: PerPillar): number => mixed(pillars, SPREADS, BASE_SPREAD);

export interface Scenario {
  name: string;
  rate: number;
}
/** Prudent, moyen, bon : trois routes pour la même répartition. */
export const scenarios = (pillars: PerPillar): [low: Scenario, middle: Scenario, high: Scenario] => {
  const [rate, spread] = [rateOf(pillars), spreadOf(pillars)];
  return [{ name: "Prudent", rate: rate - spread }, { name: "Moyen", rate }, { name: "Bon", rate: rate + spread }];
};

/** D'où l'on part. L'argent de côté compte, mais on ne lui suppose aucun rendement. */
export interface Base {
  value: number;
  aside: number;
  saving: number;
  rate: number;
}

/** Le total dans `years` années, avec la même épargne chaque mois. */
export function grow({ value, aside, saving, ...base }: Base, years: number, rate = base.rate): number {
  let v = value;
  for (let m = 0; m < Math.round(years * 12); m++) v = v * (1 + rate / 12) + saving;
  return v + aside;
}

/** Le même total, année après année. Le premier est celui d'aujourd'hui. */
export const yearly = (base: Base, years: number, rate = base.rate): number[] => Array.from({ length: years + 1 }, (_, y) => grow(base, y, rate));

/** Combien de mois avant d'atteindre un total. null : pas en 50 ans. */
export function monthsUntil(goal: number, { value, aside, saving, ...base }: Base, rate = base.rate): number | null {
  for (let m = 0, v = value; m < LONGEST; m++, v = v * (1 + rate / 12) + saving) if (v + aside >= goal) return m;
  return null;
}

/** Ce qu'une somme touchée dans `months` mois permettra d'acheter, en euros d'aujourd'hui. */
export const inTodaysMoney = (amount: number, months: number): number => amount / (1 + INFLATION) ** (months / 12);

/** Combien de mois avant un total qui achète autant que `goal` aujourd'hui : la cible monte avec les prix. */
export function monthsUntilReal(goal: number, { value, aside, saving, rate }: Base): number | null {
  for (let m = 0, v = value; m < LONGEST; m++, v = v * (1 + rate / 12) + saving) if (inTodaysMoney(v + aside, m) >= goal) return m;
  return null;
}

/** Ce qu'il faudrait verser chaque mois pour arriver en `years` années, à 50 € près. */
export function savingFor(goal: number, { value, aside, rate }: Base, years: number): number {
  const factor = (1 + rate / 12) ** (years * 12);
  const need = Math.max(0, goal - aside - value * factor) / (rate > 0 ? (factor - 1) / (rate / 12) : years * 12);
  return Math.ceil(need / 50) * 50;
}

/** Combien de mois quand l'épargne change peu à peu la répartition. `split` : où va celle du mois. Le reste garde ses proportions. */
export function monthsToward(goal: number, pillars: PerPillar, aside: number, split: (pillars: PerPillar) => PerPillar): number | null {
  let v = pillars;
  for (let m = 0; m < LONGEST; m++) {
    if (sum(v) + aside >= goal) return m;
    const [growth, more] = [1 + rateOf(v) / 12, split(v)];
    v = v.map((x, i) => x * growth + more[i]!) as PerPillar;
  }
  return null;
}

export const afterStorm = (pillars: PerPillar): number => sum(pillars.map((v, i) => v * (1 - STORM_DROP[i]!)));
/** La part des placements qu'un krach reprendrait, de 0 à 1. */
export const fallOf = (pillars: PerPillar): number => sum(weights(pillars).map((w, i) => w * STORM_DROP[i]!));

export interface Way {
  id: "sell" | "wait" | "keep";
  /** Mois pour retrouver ce qu'on avait avant le krach. null : pas en 50 ans */
  months: number | null;
}

/** Après un krach, trois façons de réagir. Sans épargne, continuer de verser revient à attendre : il n'en reste que deux. */
export function recovery(pillars: PerPillar, saving: number): Way[] {
  const before = sum(pillars);
  const base: Base = { value: afterStorm(pillars), aside: 0, saving: 0, rate: rateOf(pillars) };
  return [
    { id: "sell", months: monthsUntil(before, base, SAFE) },
    { id: "wait", months: monthsUntil(before, base) },
    ...(saving > 0 ? [{ id: "keep" as const, months: monthsUntil(before, { ...base, saving }) }] : []),
  ];
}

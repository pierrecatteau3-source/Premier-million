import { balance, risk, sum, TOLERANCE, weights } from "./analysis";
import type { MonthPlan } from "./quests";
import type { PerPillar, Profile } from "./types";

/** Ce qu'on peut faire pour équilibrer. `after` : la note de risque une fois l'action faite. */
export type Action =
  | { type: "target" }
  /** Où mettre l'épargne du mois. `missing` : ce qu'il reste à verser pour être à la cible. `after` : dans un an */
  | { type: "monthly"; split: PerPillar; missing: number; done: boolean; after: number }
  | { type: "add"; split: PerPillar; after: number }
  | { type: "move"; from: number; to: number; amount: number; after: number }
  | { type: "cushion"; months: number; missing: number };

const ESTATE = 2;
/** Sans cible, on essaie de déplacer un dixième du total */
const TRY = 0.1;

const score = (values: PerPillar): number => risk(weights(values)).score;
const add = (values: PerPillar, more: PerPillar): PerPillar => values.map((v, i) => v + more[i]!) as PerPillar;
const only = (pillar: number, amount: number): PerPillar => [0, 1, 2, 3].map((i) => (i === pillar ? amount : 0)) as PerPillar;
const move = (values: PerPillar, from: number, to: number, amount: number): PerPillar => values.map((v, i) => v + (i === to ? amount : i === from ? -amount : 0)) as PerPillar;
/** Un montant facile à passer en ordre : « 950 », « 12 000 » */
const roundDown = (n: number): number => {
  const step = Math.max(10, 10 ** (Math.floor(Math.log10(Math.max(1, n))) - 1));
  return Math.floor(n / step) * step;
};
const most = (values: number[]): number => values.indexOf(Math.max(...values));

/** Un an d'épargne qui suit la cible, mois après mois. */
function afterYear(values: PerPillar, targets: PerPillar, saving: number): PerPillar {
  let v = values;
  for (let m = 0; m < 12; m++) v = add(v, balance(v, targets, saving).monthly);
  return v;
}

/** Avec une cible, on la vise. Sans cible, on cherche seulement ce qui baisse la note de risque. L'immobilier ne se vend pas par morceaux. `months` : l'argent de côté qu'il faut, en mois de dépenses. */
export function actions(values: PerPillar, profile: Profile, plan: MonthPlan, months: number): Action[] {
  const total = sum(values);
  if (total <= 0) return [];
  const { targets, targetsChosen, monthlySaving, emergencyFund, monthlyExpenses } = profile;
  const now = score(values);
  const list: Action[] = [];
  const small = Math.max(50, total * 0.01);

  if (targetsChosen) {
    if (monthlySaving > 0) list.push({ type: "monthly", split: plan.monthly, missing: plan.balanced ? 0 : plan.total, done: plan.quests.length > 0 && plan.quests.every((i) => plan.done[i]), after: score(afterYear(values, targets, monthlySaving)) });
    else if (!plan.balanced) list.push({ type: "add", split: plan.missing, after: score(add(values, plan.missing)) });
    const gaps = values.map((v, i) => v - (total * targets[i]!) / 100);
    const from = most(gaps.map((g, i) => (i === ESTATE ? -Infinity : g)));
    const to = most(gaps.map((g) => -g));
    const amount = roundDown(Math.min(gaps[from]!, -gaps[to]!));
    if (!plan.balanced && gaps[from]! > (total * TOLERANCE) / 100 && amount >= small) list.push({ type: "move", from, to, amount, after: score(move(values, from, to, amount)) });
  } else {
    list.push({ type: "target" });
    const places = [0, 1, 3];
    if (monthlySaving > 0) {
      const scores = places.map((i) => score(add(values, only(i, monthlySaving * 12))));
      const after = Math.min(...scores);
      if (after < now) list.push({ type: "monthly", split: only(places[scores.indexOf(after)]!, monthlySaving), missing: 0, done: false, after });
    }
    const amount = roundDown(total * TRY);
    const best = places
      .flatMap((from) => places.filter((to) => to !== from && values[from]! >= amount).map((to) => ({ type: "move" as const, from, to, amount, after: score(move(values, from, to, amount)) })))
      .sort((a, b) => a.after - b.after)[0];
    if (best && amount >= small && best.after <= now - 2) list.push(best);
  }
  const aside = monthlyExpenses * months - emergencyFund;
  if (monthlyExpenses > 0 && aside >= 1) list.push({ type: "cushion", months, missing: aside });
  return list;
}

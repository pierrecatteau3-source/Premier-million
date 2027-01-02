import { balance, sum, TOLERANCE } from "./analysis";
import { asideGoal, chapterOf, CHAPTERS } from "./chapters";
import { fallOf, grow, monthsToward, monthsUntil, rateOf } from "./future";
import type { MonthPlan } from "./quests";
import type { Facts, PerPillar } from "./types";

/** Ce qu'un geste change. */
export interface Effect {
  /** Dans combien de mois l'objectif est atteint. null : pas en 50 ans */
  months: number | null;
  /** La part des placements qu'un krach reprendrait */
  fall: number;
}

/** Ce qu'on peut faire pour équilibrer, et ce que ça change. */
export type Action =
  | { type: "target" }
  /** Où mettre l'épargne du mois. `missing` : ce qu'il reste à verser pour être à la cible. La chute est celle d'après un an */
  | { type: "monthly"; split: PerPillar; missing: number; done: boolean; after: Effect }
  | { type: "add"; split: PerPillar; after: Effect }
  | { type: "move"; from: number; to: number; amount: number; after: Effect }
  | { type: "cushion"; months: number; missing: number; after: Effect };

const ESTATE = 2;
const STABLE = 3;
/** Sans cible, on ne déplace qu'un dixième du total à la fois */
const TRY = 0.1;
/** Ce qui vient d'abord, à chaque chapitre : verser, puis répartir, puis mettre à l'abri. */
const ORDER: Action["type"][][] = [["cushion", "monthly", "add", "move", "target"], ["target", "monthly", "add", "move", "cushion"], ["target", "cushion", "move", "monthly", "add"]];

const add = (values: PerPillar, more: PerPillar): PerPillar => values.map((v, i) => v + more[i]!) as PerPillar;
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

type Known = Pick<Facts, "profile" | "progress">;

/** Où l'on en est sans rien changer : la même répartition, et la même épargne. */
export const effectOf = (values: PerPillar, { monthlySaving, emergencyFund, goal }: Facts["profile"]): Effect => ({
  months: monthsUntil(goal, { value: sum(values), aside: emergencyFund, saving: monthlySaving, rate: rateOf(values) }),
  fall: fallOf(values),
});

/** L'épargne remplit d'abord l'argent de côté, qui ne rapporte rien, puis reprend sa place. */
function afterCushion(values: PerPillar, { monthlySaving, emergencyFund, goal }: Facts["profile"], missing: number): number | null {
  if (monthlySaving <= 0) return null;
  const wait = Math.ceil(missing / monthlySaving);
  const rate = rateOf(values);
  const aside = emergencyFund + missing;
  const left = monthsUntil(goal, { value: grow({ value: sum(values), aside: 0, saving: 0, rate }, wait / 12), aside, saving: monthlySaving, rate });
  return left === null ? null : wait + left;
}

/** On vise la cible choisie, ou à défaut le repère du chapitre. L'immobilier ne se vend pas par morceaux, et au premier chapitre l'épargne suffit : rien ne se vend. */
export function actions(values: PerPillar, { profile, progress }: Known, plan: MonthPlan): Action[] {
  const total = sum(values);
  if (total <= 0) return [];
  const { n, mix } = chapterOf(progress.flags);
  const { targets, targetsChosen, monthlySaving, emergencyFund, monthlyExpenses, goal } = profile;
  const aim = targetsChosen ? targets : mix;
  const list: Action[] = [];

  if (!targetsChosen) list.push({ type: "target" });
  if (monthlySaving > 0) {
    const split = targetsChosen ? plan.monthly : balance(values, aim, monthlySaving).monthly;
    list.push({ type: "monthly", split, missing: !targetsChosen || plan.balanced ? 0 : plan.total, done: plan.quests.length > 0 && plan.quests.every((i) => plan.done[i]), after: { months: monthsToward(goal, values, emergencyFund, (v) => balance(v, aim, monthlySaving).monthly), fall: fallOf(afterYear(values, aim, monthlySaving)) } });
  } else if (targetsChosen && !plan.balanced) list.push({ type: "add", split: plan.missing, after: effectOf(add(values, plan.missing), profile) });

  const gaps = values.map((v, i) => v - (total * aim[i]!) / 100);
  const from = most(gaps.map((g, i) => (i === ESTATE ? -Infinity : g)));
  /* Au dernier chapitre, sans cible choisie, le stable passe avant le reste */
  const to = !targetsChosen && n === CHAPTERS.length && gaps[STABLE]! < 0 ? STABLE : most(gaps.map((g) => -g));
  const amount = roundDown(Math.min(gaps[from]!, -gaps[to]!, targetsChosen ? Infinity : total * TRY));
  if (gaps[from]! > (total * TOLERANCE) / 100 && amount >= Math.max(50, total * 0.01) && !(n === 1 && monthlySaving > 0)) {
    const after = effectOf(move(values, from, to, amount), profile);
    /* Sans cible choisie, l'appli ne propose jamais d'elle-même un déplacement qui aggrave un krach */
    if (targetsChosen || after.fall < fallOf(values)) list.push({ type: "move", from, to, amount, after });
  }
  const months = asideGoal({ profile, progress });
  if (months) {
    const missing = monthlyExpenses * months - emergencyFund;
    list.push({ type: "cushion", months, missing, after: { months: afterCushion(values, profile, missing), fall: fallOf(values) } });
  }
  return ORDER[n - 1]!.flatMap((type) => list.filter((a) => a.type === type));
}

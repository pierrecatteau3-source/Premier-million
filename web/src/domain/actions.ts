import { balance, risk, sum, TOLERANCE, weights } from "./analysis";
import { asideGoal, chapterOf, CHAPTERS } from "./chapters";
import type { MonthPlan } from "./quests";
import type { Facts, PerPillar } from "./types";

/** Ce qu'on peut faire pour équilibrer. `after` : la note de risque une fois l'action faite. */
export type Action =
  | { type: "target" }
  /** Où mettre l'épargne du mois. `missing` : ce qu'il reste à verser pour être à la cible. `after` : dans un an */
  | { type: "monthly"; split: PerPillar; missing: number; done: boolean; after: number }
  | { type: "add"; split: PerPillar; after: number }
  | { type: "move"; from: number; to: number; amount: number; after: number }
  | { type: "cushion"; months: number; missing: number };

const ESTATE = 2;
const STABLE = 3;
/** Sans cible, on ne déplace qu'un dixième du total à la fois */
const TRY = 0.1;
/** Ce qui vient d'abord, à chaque chapitre : verser, puis répartir, puis mettre à l'abri. */
const ORDER: Action["type"][][] = [["cushion", "monthly", "add", "move", "target"], ["target", "monthly", "add", "move", "cushion"], ["target", "cushion", "move", "monthly", "add"]];

const score = (values: PerPillar): number => risk(weights(values)).score;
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

/** On vise la cible choisie, ou à défaut le repère du chapitre. L'immobilier ne se vend pas par morceaux, et au premier chapitre l'épargne suffit : rien ne se vend. */
export function actions(values: PerPillar, { profile, progress }: Pick<Facts, "profile" | "progress">, plan: MonthPlan): Action[] {
  const total = sum(values);
  if (total <= 0) return [];
  const { n, mix } = chapterOf(progress.flags);
  const { targets, targetsChosen, monthlySaving, emergencyFund, monthlyExpenses } = profile;
  const aim = targetsChosen ? targets : mix;
  const list: Action[] = [];

  if (!targetsChosen) list.push({ type: "target" });
  if (monthlySaving > 0) {
    const split = targetsChosen ? plan.monthly : balance(values, aim, monthlySaving).monthly;
    list.push({ type: "monthly", split, missing: !targetsChosen || plan.balanced ? 0 : plan.total, done: plan.quests.length > 0 && plan.quests.every((i) => plan.done[i]), after: score(afterYear(values, aim, monthlySaving)) });
  } else if (targetsChosen && !plan.balanced) list.push({ type: "add", split: plan.missing, after: score(add(values, plan.missing)) });

  const gaps = values.map((v, i) => v - (total * aim[i]!) / 100);
  const from = most(gaps.map((g, i) => (i === ESTATE ? -Infinity : g)));
  /* Au dernier chapitre, sans cible choisie, le stable passe avant le reste */
  const to = !targetsChosen && n === CHAPTERS.length && gaps[STABLE]! < 0 ? STABLE : most(gaps.map((g) => -g));
  const amount = roundDown(Math.min(gaps[from]!, -gaps[to]!, targetsChosen ? Infinity : total * TRY));
  if (gaps[from]! > (total * TOLERANCE) / 100 && amount >= Math.max(50, total * 0.01) && !(n === 1 && monthlySaving > 0)) {
    const after = score(move(values, from, to, amount));
    /* Sans cible choisie, l'appli ne propose jamais d'elle-même un déplacement plus risqué */
    if (targetsChosen || after < score(values)) list.push({ type: "move", from, to, amount, after });
  }
  const months = asideGoal({ profile, progress });
  if (months) list.push({ type: "cushion", months, missing: monthlyExpenses * months - emergencyFund });
  return ORDER[n - 1]!.flatMap((type) => list.filter((a) => a.type === type));
}

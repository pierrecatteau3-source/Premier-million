import { balance, sum, type Balance } from "./analysis";
import { addDays, monthOf } from "./dates";
import { PILLARS, type Facts, type PerPillar } from "./types";
import type { Ledger } from "./valuation";

export interface MonthPlan extends Balance {
  /** Tu as choisi ta répartition. Sinon, rien n'est à renforcer : l'appli ne vise rien à ta place */
  chosen: boolean;
  /** Quête finie : la part d'épargne prévue pour ce pilier a été versée ce mois-ci */
  done: [boolean, boolean, boolean, boolean];
  /** Les piliers à renforcer, du plus en retard au moins en retard */
  quests: number[];
}

const NO_PLAN: Omit<MonthPlan, "chosen"> = { missing: [0, 0, 0, 0], total: 0, monthly: [0, 0, 0, 0], balanced: false, done: [false, false, false, false], quests: [] };

/**
 * Ce qui manque se compte sur l'île d'aujourd'hui. Les montants du mois, eux, partent de l'île au 1er du mois :
 * ils ne bougent pas pendant que tu verses.
 */
export function monthPlan(facts: Pick<Facts, "profile">, ledger: Ledger): MonthPlan {
  const { targets, targetsChosen, monthlySaving } = facts.profile;
  if (!targetsChosen) return { ...NO_PLAN, chosen: false };
  const month = monthOf(ledger.today);
  const eve = addDays(`${month}-01`, -1);
  const start = [0, 0, 0, 0] as PerPillar;
  for (const a of ledger.assets) start[PILLARS.indexOf(a.pillar)]! += ledger.valueAt(a, eve);
  const now = ledger.pillars();
  const from = sum(start) > 0 ? start : now;
  const plan = balance(from, targets, monthlySaving);
  const quests = sum(from) > 0 ? [0, 1, 2, 3].filter((i) => plan.missing[i]! > 0 && plan.monthly[i]! > 0).sort((a, b) => plan.monthly[b]! - plan.monthly[a]!) : [];
  const done = PILLARS.map((_, i) => quests.includes(i) && ledger.netInPillar(i, month) >= plan.monthly[i]! * 0.95) as MonthPlan["done"];
  return { ...balance(now, targets, monthlySaving), monthly: plan.monthly, chosen: true, done, quests };
}

export const questId = (month: string, pillar: number): string => `${month}:${PILLARS[pillar]}`;

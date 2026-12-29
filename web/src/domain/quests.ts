import { balance, sum, type Balance } from "./analysis";
import { addDays, monthOf } from "./dates";
import { PILLARS, type Facts, type PerPillar } from "./types";
import type { Ledger } from "./valuation";

export interface MonthPlan extends Balance {
  /** Quête finie : la part d'épargne prévue pour ce pilier a été versée ce mois-ci */
  done: [boolean, boolean, boolean, boolean];
  /** Les piliers à renforcer, du plus en retard au moins en retard */
  quests: number[];
}

/** Le plan du mois part de l'île au 1er du mois : les montants ne bougent pas pendant que tu verses. */
export function monthPlan(facts: Pick<Facts, "profile">, ledger: Ledger): MonthPlan {
  const month = monthOf(ledger.today);
  const eve = addDays(`${month}-01`, -1);
  const start = [0, 0, 0, 0] as PerPillar;
  for (const a of ledger.assets) start[PILLARS.indexOf(a.pillar)]! += ledger.valueAt(a, eve);
  const from = sum(start) > 0 ? start : ledger.pillars();
  const plan = balance(from, facts.profile.targets, facts.profile.monthlySaving);
  const quests = sum(from) > 0 ? [0, 1, 2, 3].filter((i) => plan.missing[i]! > 0 && plan.monthly[i]! > 0).sort((a, b) => plan.monthly[b]! - plan.monthly[a]!) : [];
  const done = PILLARS.map((_, i) => quests.includes(i) && ledger.netInPillar(i, month) >= plan.monthly[i]! * 0.95) as MonthPlan["done"];
  return { ...plan, done, quests };
}

export const questId = (month: string, pillar: number): string => `${month}:${PILLARS[pillar]}`;

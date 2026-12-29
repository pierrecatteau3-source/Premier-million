import { addMonths } from "./dates";
import type { MonthSummary } from "./valuation";

export interface Streak {
  /** Mois versés d'affilée, le mois en cours compris s'il est déjà fait */
  current: number;
  best: number;
  /** L'année du joker, si celui de cette année a servi */
  jokerUsed: boolean;
  thisMonthDone: boolean;
}

/** Un joker par année civile couvre un mois manqué sans casser la série. Le mois en cours ne la casse jamais. */
export function streak(months: Pick<MonthSummary, "month" | "net">[], thisMonth: string): Streak {
  const done = new Set(months.filter((m) => m.net > 0).map((m) => m.month));
  const first = [...done].sort()[0];
  if (!first) return { current: 0, best: 0, jokerUsed: false, thisMonthDone: false };
  let run = 0;
  let best = 0;
  let jokers = new Set<string>();
  let pending: string | null = null;
  for (let m = first; m <= thisMonth; m = addMonths(m, 1)) {
    const year = m.slice(0, 4);
    if (done.has(m)) {
      if (pending) jokers.add(pending);
      pending = null;
      run++;
    } else if (m === thisMonth) break;
    else if (!pending && !jokers.has(year)) pending = year;
    else {
      run = 0;
      pending = null;
      jokers = new Set();
    }
    best = Math.max(best, run);
  }
  return { current: run, best, jokerUsed: jokers.has(thisMonth.slice(0, 4)) || pending === thisMonth.slice(0, 4), thisMonthDone: done.has(thisMonth) };
}

/** Une année civile entière, douze versements, aucun joker. */
export function hasFullYear(months: Pick<MonthSummary, "month" | "net">[]): boolean {
  const perYear = new Map<string, number>();
  for (const m of months) if (m.net > 0) perYear.set(m.month.slice(0, 4), (perYear.get(m.month.slice(0, 4)) ?? 0) + 1);
  return [...perYear.values()].some((n) => n === 12);
}

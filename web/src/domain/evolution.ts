import type { IsoDate } from "@shared/api";
import { addDays, addMonths, daysBetween, monthOf, monthsBefore, startOfDay } from "./dates";
import type { Asset, Movement } from "./types";
import type { CurvePoint, Ledger, MonthSummary } from "./valuation";

/** Comment un compte a évolué : une période, sa courbe, et ce qu'elle a rapporté sans confondre versement et gain. */
export type Period = "day" | "month" | "year" | "all";

const DAY = 86_400_000;
const WEEK = 7;

export interface Point {
  date: IsoDate;
  at: number;
  value: number;
  /** Le repère sous la courbe : au-dessus, tu gagnes ; en dessous, tu perds */
  base: number;
  /** Gagné ou perdu depuis le début de la période */
  gain: number;
}

interface Read {
  points: Point[];
  /** Les points portent une heure, pas seulement un jour */
  hourly: boolean;
  /** Depuis le tout premier achat : on part de zéro, pour qu'il compte lui aussi */
  whole: boolean;
  high: Point;
  low: Point;
}

/** Ce qu'une période a rapporté : un versement n'est jamais compté comme un gain. */
export interface Result {
  start: number;
  gain: number;
  /** Rapporté à ce qui était là au départ, plus ce qui a été versé depuis. null si ça n'a pas de sens */
  ratio: number | null;
  /** Versé moins retiré */
  put: number;
  income: number;
  fees: number;
}

export interface Evolution extends Read, Result {}

export interface Span {
  from: number;
  start: IsoDate;
  hourly: boolean;
  whole: boolean;
  /** Entre deux points d'une courbe à l'heure */
  minutes: number;
}

/** D'où part la courbe. Sur un jour, ou quand tout a moins d'une semaine, on la lit à l'heure près. */
export function spanOf(ledger: Ledger, period: Period, now: number): Span | null {
  const { firstDate: first, today } = ledger;
  if (!first || first > today) return null;
  const born = startOfDay(first);
  const young = born >= now - WEEK * DAY;
  if (period === "day" || young) {
    const from = Math.max(born, period === "day" ? now - DAY : now - WEEK * DAY);
    return { from, start: first, hourly: true, whole: from === born, minutes: now - from > DAY ? 60 : 15 };
  }
  const start = period === "month" ? monthsBefore(today, 1) : period === "year" ? monthsBefore(today, 12) : first;
  const whole = start <= first;
  return { from: 0, start: whole ? first : start, hourly: false, whole, minutes: 0 };
}

const curveOf = (ledger: Ledger, span: Span, now: number): CurvePoint[] => (span.hourly ? ledger.curveByHour(span.from, now, span.minutes) : ledger.curve(span.start));

function read(points: Point[], { hourly, whole }: Span): Read {
  let [high, low] = [points[0]!, points[0]!];
  for (const p of points) {
    if (p.value > high.value) high = p;
    if (p.value < low.value) low = p;
  }
  return { points, hourly, whole, high, low };
}

const ZERO = { value: 0, invested: 0, gain: 0 };

function resultOf(ledger: Ledger, whole: boolean, first: CurvePoint, to: CurvePoint): Result {
  const from = whole ? ZERO : first;
  const gain = to.gain - from.gain;
  const put = to.invested - from.invested;
  const engaged = from.value + Math.max(0, put);
  const fees = ledger.feesAt(ledger.today) - (whole ? 0 : ledger.feesAt(first.date));
  return { start: from.value, gain, ratio: engaged > 0 ? gain / engaged : null, put, income: gain - (to.value - from.value) + put, fees };
}

/** La valeur du compte. L'écart entre la courbe et son repère, c'est ce que la période a fait gagner. */
export function evolution(ledger: Ledger, period: Period, now: number): Evolution | null {
  const span = spanOf(ledger, period, now);
  const curve = span && curveOf(ledger, span, now);
  if (!span || !curve || curve.length < 2) return null;
  const from = span.whole ? ZERO : curve[0]!;
  const points = curve.map((p) => ({ date: p.date, at: p.at, value: p.value, base: from.value + p.invested - from.invested, gain: p.gain - from.gain }));
  return { ...read(points, span), ...resultOf(ledger, span.whole, curve[0]!, curve.at(-1)!) };
}

/** Le même bilan sans la courbe : seulement le premier et le dernier point. */
export function result(ledger: Ledger, period: Period, now: number): Result | null {
  const span = spanOf(ledger, period, now);
  if (!span) return null;
  const ends = span.hourly ? ledger.curveByHour(span.from, now, Infinity) : ledger.curve(span.start, 1);
  return ends.length < 2 ? null : resultOf(ledger, span.whole, ends[0]!, ends.at(-1)!);
}

/** Les cours à l'heure qu'il faut pour cette courbe : seulement ce qui a été détenu pendant la semaine. */
export function recentNeeds(ledger: Ledger): string[] {
  const since = addDays(ledger.today, -WEEK - 1);
  return [...new Set(ledger.assets.flatMap((a) => (a.pricing === "market" && a.instrument && (ledger.quantityAt(a, ledger.today) > 0 || ledger.movementsOf(a.id).some((m) => m.date >= since)) ? [a.instrument] : [])))];
}

/** Avant deux mois, un rendement par an ne veut rien dire. */
const SETTLED = 60;
/** Ce qui se compare dans le temps : ni prix ni date inventés, et assez de recul. null : trop tôt. */
export function settled(ledger: Ledger, keep: (asset: Asset) => boolean = () => true): Ledger | null {
  const known = ledger.only((a) => !a.costUnknown && !a.dateUnknown && keep(a));
  return known.firstDate && known.firstDate <= addDays(ledger.today, -SETTLED) ? known : null;
}

/**
 * Le rendement par an qui explique la valeur d'aujourd'hui, versement par versement. null quand c'est trop tôt.
 * Un bien noté sans prix ou sans date d'achat n'y entre pas : son rendement serait inventé.
 */
export function yearlyReturn(ledger: Ledger): number | null {
  const { today } = ledger;
  const known = settled(ledger);
  if (!known) return null;
  const flows = known.movements.filter((m) => m.date <= today).map((m) => [daysBetween(m.date, today) / 365, m.type === "buy" ? -(m.amount + m.fees) : m.amount - m.fees] as const);
  flows.push([0, known.totalAt(today)]);
  const worth = (rate: number): number => flows.reduce((sum, [years, amount]) => sum + amount * (1 + rate) ** years, 0);
  let [low, high] = [-0.95, 4];
  if (worth(low) * worth(high) > 0) return null;
  for (let i = 0; i < 50; i++) {
    const middle = (low + high) / 2;
    if (worth(low) * worth(middle) <= 0) high = middle;
    else low = middle;
  }
  return (low + high) / 2;
}

/** Ce qui est versé d'habitude chaque mois, lu dans les fichiers des courtiers. null sans régularité. */
export function usualSaving(ledger: Ledger): number | null {
  const month = monthOf(ledger.today);
  const months = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 6));
  const bought = months.map((m) => ledger.movements.reduce((sum, x) => (x.type === "buy" && x.externalId && monthOf(x.date) === m ? sum + x.amount + x.fees : sum), 0)).filter((x) => x > 0);
  if (bought.length < 3) return null;
  bought.sort((a, b) => a - b);
  const middle = bought.length >> 1;
  const usual = bought.length % 2 ? bought[middle]! : (bought[middle - 1]! + bought[middle]!) / 2;
  return Math.round(usual / 10) * 10 || null;
}

/** Les achats dont la date est vraie : celle d'un bien noté sans date a été posée loin derrière. */
const boughtOn = (ledger: Ledger, { id, dateUnknown }: Asset) => ledger.movementsOf(id).filter((m) => m.type === "buy").slice(dateUnknown ? 1 : 0);

/** Ce que « J'ai versé » propose : les placements du dernier acheté au plus ancien, celui dont c'est le tour, et son montant habituel. */
export interface NextBuy {
  assets: Asset[];
  amountFor: (asset: Asset) => number;
}
export function nextBuy(ledger: Ledger, monthlySaving: number): NextBuy | null {
  const month = monthOf(ledger.today);
  const list = ledger.holdings().map(({ asset, value }) => ({ asset, value, buys: boughtOn(ledger, asset) })).map((x) => ({ ...x, last: x.buys.at(-1) }));
  if (!list.length) return null;
  /* Plusieurs placements chaque mois : celui du mois dernier, pas encore servi, passe d'abord */
  const waiting = (last: Movement | undefined): boolean => !!last && monthOf(last.date) === addMonths(month, -1);
  list.sort((a, b) => Number(waiting(b.last)) - Number(waiting(a.last)) || (a.last?.date === b.last?.date ? b.value - a.value : (a.last?.date ?? "") < (b.last?.date ?? "") ? 1 : -1));
  const paid = ledger.movements.reduce((sum, m) => (m.type === "buy" && monthOf(m.date) === month ? sum + m.amount + m.fees : sum), 0);
  return {
    assets: list.map((x) => x.asset),
    amountFor: (asset) => {
      const { buys = [], last } = list.find((x) => x.asset.id === asset.id) ?? {};
      /* Un seul achat est souvent la mise de départ : l'épargne du mois est plus sûre */
      const usual = buys.length > 1 || monthlySaving <= 0 ? (last?.amount ?? 0) : monthlySaving - paid > 0 ? monthlySaving - paid : monthlySaving;
      return Math.round(usual);
    },
  };
}

export interface MonthReturn {
  month: string;
  /** Gagné ou perdu, rapporté à ce qui était placé. null : rien n'était placé ce mois-là */
  ratio: number | null;
}

/** Les douze derniers mois, celui en cours compris. */
export function lastYear(months: MonthSummary[], today: IsoDate): MonthReturn[] {
  const known = new Map(months.map((m) => [m.month, m]));
  const now = monthOf(today);
  return Array.from({ length: 12 }, (_, i) => {
    const month = addMonths(now, i - 11);
    const m = known.get(month);
    const placed = m ? (known.get(addMonths(month, -1))?.value ?? 0) + Math.max(0, m.net) : 0;
    return { month, ratio: m && placed > 0 ? m.gain / placed : null };
  });
}

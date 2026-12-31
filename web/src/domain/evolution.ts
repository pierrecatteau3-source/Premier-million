import type { IsoDate } from "@shared/api";
import { addDays, fromIso, monthsBefore, startOfDay } from "./dates";
import type { Asset } from "./types";
import type { CurvePoint, Ledger } from "./valuation";

/** Comment un compte a évolué : une période, sa courbe, et ce qu'elle a rapporté sans confondre versement et gain. */
export type Period = "day" | "week" | "month" | "year" | "all";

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

export interface Evolution extends Read {
  start: number;
  gain: number;
  /** Rapporté à ce qui était là au départ, plus ce qui a été versé depuis. null si ça n'a pas de sens */
  ratio: number | null;
  /** Versé moins retiré */
  put: number;
  income: number;
}

export interface PriceEvolution extends Read {
  ratio: number;
  marks: { id: string; at: number; value: number; type: "buy" | "sell" }[];
}

interface Span {
  from: number;
  start: IsoDate;
  hourly: boolean;
  whole: boolean;
  /** Entre deux points d'une courbe à l'heure */
  minutes: number;
}

/** D'où part la courbe. Sur une semaine ou moins, on la lit à l'heure près. */
export function spanOf(ledger: Ledger, period: Period, now: number): Span | null {
  const { firstDate: first, today } = ledger;
  if (!first || first > today) return null;
  const born = startOfDay(first);
  const young = born >= now - WEEK * DAY;
  if (period === "day" || period === "week" || young) {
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

/** La valeur du compte. L'écart entre la courbe et son repère, c'est ce que la période a fait gagner. */
export function evolution(ledger: Ledger, period: Period, now: number): Evolution | null {
  const span = spanOf(ledger, period, now);
  const curve = span && curveOf(ledger, span, now);
  if (!span || !curve || curve.length < 2) return null;
  const from = span.whole ? { value: 0, invested: 0, gain: 0 } : curve[0]!;
  const to = curve.at(-1)!;
  const gain = to.gain - from.gain;
  const put = to.invested - from.invested;
  const engaged = from.value + Math.max(0, put);
  const points = curve.map((p) => ({ date: p.date, at: p.at, value: p.value, base: from.value + p.invested - from.invested, gain: p.gain - from.gain }));
  return { ...read(points, span), start: from.value, gain, ratio: engaged > 0 ? gain / engaged : null, put, income: gain - (to.value - from.value) + put };
}

/** Le cours d'une part, à côté de ton prix moyen, avec tes achats et tes ventes. */
export function priceEvolution(ledger: Ledger, asset: Asset, period: Period, now: number): PriceEvolution | null {
  const span = spanOf(ledger, period, now);
  if (!span) return null;
  let paid = 0;
  const points: Point[] = [];
  for (const p of curveOf(ledger, span, now)) {
    const { quantity, cost } = ledger.booksOf(asset, p.date);
    const value = p.at === now ? ledger.priceAt(asset, ledger.today)?.value : span.hourly ? ledger.priceAtTime(asset, p.at) : ledger.priceAt(asset, p.date)?.value;
    /* Tout vendu puis racheté : entre les deux, on garde le dernier prix moyen */
    if (quantity > 0) paid = cost / quantity;
    if (value) points.push({ date: p.date, at: p.at, value, base: paid, gain: value - paid });
  }
  if (points.length < 2) return null;
  const [first, last] = [points[0]!, points.at(-1)!];
  const marks = ledger.movementsOf(asset.id).flatMap((m) => {
    const value = ledger.unitPrice(asset, m);
    return m.type === "income" || !value || m.date < first.date || m.date > last.date ? [] : [{ id: m.id, at: Math.min(last.at, Math.max(first.at, fromIso(m.date).getTime())), value, type: m.type }];
  });
  return { ...read(points, span), ratio: last.value / first.value - 1, marks };
}

/** Les cours à l'heure qu'il faut pour cette courbe : seulement ce qui a été détenu pendant la semaine. */
export function recentNeeds(ledger: Ledger): string[] {
  const since = addDays(ledger.today, -WEEK - 1);
  return [...new Set(ledger.assets.flatMap((a) => (a.pricing === "market" && a.instrument && (ledger.quantityAt(a, ledger.today) > 0 || ledger.movementsOf(a.id).some((m) => m.date >= since)) ? [a.instrument] : [])))];
}

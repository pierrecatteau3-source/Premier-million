import type { IsoDate } from "@shared/api";
import { fromIso } from "./dates";
import { evolution, settled, spanOf, yearlyReturn, type Period, type Point } from "./evolution";
import type { Asset } from "./types";
import { PAID, type Ledger } from "./valuation";

/** Ce qu'on lit en touchant un bloc : l'histoire année par année, la pire baisse, le fonds monde, et le prix d'une part. */

export interface YearResult {
  year: number;
  /** Versé moins retiré */
  put: number;
  income: number;
  gain: number;
  /** Comme pour une période : rapporté à ce qui était là au départ, plus ce qui a été versé. null si ça n'a pas de sens */
  ratio: number | null;
}

/** Chaque année, de la plus récente à la première. Un bien sans date d'achat n'a sa place dans aucune : son gain est à part. */
export function years(ledger: Ledger): { list: YearResult[]; undated: number } {
  const { today } = ledger;
  const dated = ledger.only((a) => !a.dateUnknown);
  const undated = ledger.only((a) => !!a.dateUnknown && !a.costUnknown).gainAt(today);
  const list: YearResult[] = [];
  if (!dated.firstDate || dated.firstDate > today) return { list, undated };
  const last = Number(today.slice(0, 4));
  let before = { value: 0, invested: 0, income: 0, gain: 0 };
  for (let year = Number(dated.firstDate.slice(0, 4)); year <= last; year++) {
    const end = year === last ? today : `${year}-12-31`;
    const now = { value: dated.totalAt(end), invested: dated.investedAt(end), income: dated.incomeAt(end), gain: dated.gainAt(end) };
    const [put, gain] = [now.invested - before.invested, now.gain - before.gain];
    const engaged = before.value + Math.max(0, put);
    list.unshift({ year, put, income: now.income - before.income, gain, ratio: engaged > 0 ? gain / engaged : null });
    before = now;
  }
  return { list, undated };
}

export interface Fall {
  /** De 0 à 1 */
  depth: number;
  from: IsoDate;
  low: IsoDate;
  /** Le jour où tout était rattrapé. null : pas encore */
  back: IsoDate | null;
}

/** En dessous, ce n'est qu'un frémissement. */
const SHIVER = 0.005;

/** La plus forte baisse vraiment vécue. Un versement ou un retrait n'y change rien : seule la performance compte. null : trop tôt, ou jamais de baisse. */
export function worstFall(ledger: Ledger): Fall | null {
  const known = settled(ledger);
  if (!known) return null;
  const curve = known.curve(known.firstDate!, 500);
  let index = 1;
  const path = curve.map((p, i) => {
    const before = curve[i - 1];
    const base = before ? before.value + Math.max(0, p.invested - before.invested) : 0;
    if (before && base > 0) index *= Math.max(0, 1 + (p.gain - before.gain) / base);
    return { date: p.date, index };
  });
  let peak = path[0]!;
  let worst = { depth: 0, top: peak, low: peak };
  for (const p of path) {
    if (p.index > peak.index) peak = p;
    const depth = 1 - p.index / peak.index;
    if (depth > worst.depth) worst = { depth, top: peak, low: p };
  }
  const { depth, top, low } = worst;
  return depth < SHIVER ? null : { depth, from: top.date, low: low.date, back: path.find((p) => p.date > low.date && p.index >= top.index * 0.9999)?.date ?? null };
}

/** Le fonds auquel on se compare : il suit les 1 400 plus grandes entreprises du monde, en euros, dividendes compris. */
const WORLD = "equity:CW8.PA:LU1681043599";
export const WORLD_FUND: Asset = { id: "monde", name: "Fonds monde", pillar: "stocks", kind: "fund", pricing: "market", instrument: WORLD, createdAt: "1970-01-01" };

/** Ce qui se compare à un fonds : les placements cotés, avec leur prix et leur date d'achat. */
export function comparable(ledger: Ledger): Ledger | null {
  const own = settled(ledger, (a) => a.pricing === "market");
  /* Tout est déjà dans ce fonds : rien à comparer */
  return own?.assets.every((a) => a.instrument?.startsWith("equity:CW8.PA")) ? null : own;
}

export interface Versus {
  /** La courbe est la tienne, son repère est le fonds monde */
  points: Point[];
  mine: { gain: number; yearly: number | null };
  world: { gain: number; yearly: number | null };
}

/** « Et si tu avais tout mis dans un fonds monde ? » : tes versements et tes retraits, rejoués aux mêmes dates. null : trop tôt, ou son cours manque. */
export function againstWorld(ledger: Ledger, now: number): Versus | null {
  const own = comparable(ledger);
  const other = own?.inStead(WORLD_FUND);
  const [mine, world] = [own && evolution(own, "all", now), other && evolution(other, "all", now)];
  if (!own || !other || !mine || !world || mine.points.length !== world.points.length) return null;
  return {
    points: mine.points.map((p, i) => ({ ...p, base: world.points[i]!.value, gain: p.gain - world.points[i]!.gain })),
    mine: { gain: mine.gain, yearly: yearlyReturn(own) },
    world: { gain: world.gain, yearly: yearlyReturn(other) },
  };
}

export interface Mark {
  id: string;
  at: number;
  value: number;
  type: "buy" | "sell";
}

export interface PriceCurve {
  points: Point[];
  hourly: boolean;
  marks: Mark[];
  /** Le prix payé en moyenne est connu : il se dessine */
  paid: boolean;
}

/** Au-delà, les points se touchent : ceux d'un même moment n'en font plus qu'un, à leur prix moyen. */
const SLOTS = 36;

/** Le prix d'une part sur la période, ce que tu l'as payée en moyenne, et où tu as acheté et vendu. null : pas de cours. */
export function priceCurve(ledger: Ledger, asset: Asset, period: Period, now: number): PriceCurve | null {
  const own = ledger.only((a) => a.id === asset.id);
  const span = spanOf(own, period, now);
  if (!span || (own.priceAt(asset, ledger.today)?.source ?? PAID) === PAID) return null;
  const dates = span.hourly ? own.curveByHour(span.from, now, span.minutes) : own.curve(span.start);
  if (dates.length < 2) return null;
  const last = dates.length - 1;
  let average = 0;
  const points = dates.map(({ date, at }, i): Point => {
    const value = span.hourly && i < last ? own.priceAtTime(asset, at) : (own.priceAt(asset, date)?.value ?? 0);
    const { quantity, cost } = own.booksOf(asset, date);
    if (quantity > 0) average = cost / quantity;
    return { date, at, value, base: average || value, gain: asset.costUnknown ? 0 : quantity * (value - average) };
  });
  const [from, to] = [points[0]!.at, points[last]!.at];
  const slots = new Map<string, { at: number; amount: number; parts: number; type: Mark["type"] }>();
  for (const m of own.movementsOf(asset.id).slice(asset.costUnknown || asset.dateUnknown ? 1 : 0)) {
    if (m.type === "income" || !(m.quantity > 0) || m.date < points[0]!.date || m.date > ledger.today) continue;
    const at = Math.min(to, Math.max(from, fromIso(m.date).getTime()));
    const key = `${m.type}:${Math.floor(((at - from) / (to - from)) * SLOTS)}`;
    const slot = slots.get(key) ?? { at: 0, amount: 0, parts: 0, type: m.type };
    const parts = m.amount / own.unitPrice(asset, m);
    slots.set(key, { ...slot, at: slot.at + at * parts, amount: slot.amount + m.amount, parts: slot.parts + parts });
  }
  const marks = [...slots].filter(([, s]) => s.parts > 0).map(([id, s]): Mark => ({ id, at: s.at / s.parts, value: s.amount / s.parts, type: s.type }));
  return { points, hourly: span.hourly, marks, paid: !asset.costUnknown };
}

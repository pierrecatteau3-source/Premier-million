import type { IsoDate } from "@shared/api";
import { addMonths, endOfMonth, monthOf, toIso } from "./dates";
import { PILLARS, type Asset, type Estimate, type Market, type Movement, type PerPillar, type Pillar } from "./types";

/**
 * La règle unique : valeur d'un jour = quantité détenue × clôture × taux de change,
 * avec le dernier cours connu les week-ends. Rien n'est enregistré : corriger un achat ancien corrige toute la courbe.
 */

type Points = readonly (readonly [IsoDate, number])[];

/** Le dernier point à cette date ou avant. */
export function lastAt(points: Points, date: IsoDate): readonly [IsoDate, number] | null {
  let lo = 0;
  let hi = points.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid]![0] <= date) lo = mid + 1;
    else hi = mid;
  }
  return lo ? points[lo - 1]! : null;
}

const byDate = (a: { date: IsoDate; id: string; type?: string }, b: { date: IsoDate; id: string; type?: string }): number =>
  a.date < b.date ? -1 : a.date > b.date ? 1 : (a.type === "sell" ? 1 : 0) - (b.type === "sell" ? 1 : 0) || (a.id < b.id ? -1 : 1);

/** Une division d'action multiplie les parts achetées avant elle. */
const splitFactor = (splits: Points, date: IsoDate): number => splits.reduce((f, [d, ratio]) => (d > date ? f * ratio : f), 1);

const EPSILON = 1e-9;

export interface AssetState {
  asset: Asset;
  /** En parts d'aujourd'hui, divisions d'actions comprises */
  quantity: number;
  value: number;
  /** Prix payé pour ce que tu détiens encore */
  cost: number;
  gain: number;
  gainRatio: number;
  /** Gains des ventes passées, et revenus reçus */
  realized: number;
  income: number;
  price: PriceInfo | null;
}

export interface PriceInfo {
  /** En euros */
  value: number;
  date: IsoDate;
  /** Heure exacte quand c'est un cours du jour */
  at: number | null;
  source: string;
}

export interface MonthSummary {
  month: string;
  /** Achats moins ventes */
  net: number;
  sells: number;
  income: number;
  value: number;
  gain: number;
}

export interface CurvePoint {
  date: IsoDate;
  value: number;
  invested: number;
}

export class Ledger {
  readonly assets: Asset[];
  readonly movements: Movement[];
  private readonly perAsset = new Map<string, { asset: Asset; movements: Movement[]; estimates: Estimate[] }>();

  constructor(
    facts: { assets: Asset[]; movements: Movement[]; estimates: Estimate[] },
    private readonly market: Market,
    readonly today: IsoDate,
  ) {
    this.assets = facts.assets;
    for (const asset of facts.assets) this.perAsset.set(asset.id, { asset, movements: [], estimates: [] });
    this.movements = facts.movements.filter((m) => this.perAsset.has(m.assetId)).sort(byDate);
    for (const m of this.movements) this.perAsset.get(m.assetId)!.movements.push(m);
    for (const e of [...facts.estimates].sort(byDate)) this.perAsset.get(e.assetId)?.estimates.push(e);
  }

  get firstDate(): IsoDate | null {
    return this.movements[0]?.date ?? null;
  }

  /** Les mêmes comptes, pour un seul pilier. */
  only(pillar: Pillar): Ledger {
    const estimates = [...this.perAsset.values()].flatMap((x) => x.estimates);
    return new Ledger({ assets: this.assets.filter((a) => a.pillar === pillar), movements: this.movements, estimates }, this.market, this.today);
  }

  movementsOf(assetId: string): Movement[] {
    return this.perAsset.get(assetId)?.movements ?? [];
  }

  estimatesOf(assetId: string): Estimate[] {
    return this.perAsset.get(assetId)?.estimates ?? [];
  }

  splitsOf(asset: Asset): Points {
    return (asset.instrument && this.market.series.get(asset.instrument)?.splits) || [];
  }

  /** Taux pour passer de la devise à l'euro, ou null si on ne le connaît pas : jamais un dollar compté comme un euro. */
  private toEur(currency: string, date: IsoDate): number | null {
    if (currency === "EUR") return 1;
    const points = this.market.rates.get(currency)?.points;
    const rate = points?.length ? (lastAt(points, date) ?? points[0]!)[1] : 0;
    return rate > 0 ? 1 / rate : null;
  }

  priceAt(asset: Asset, date: IsoDate): PriceInfo | null {
    if (asset.pricing !== "market" || !asset.instrument) return null;
    const series = this.market.series.get(asset.instrument);
    const close = series ? lastAt(series.points, date) : null;
    const quote = this.market.quotes.get(asset.instrument);
    if (quote && quote.price > 0) {
      const quoteDate = toIso(new Date(quote.at));
      if (quoteDate <= date && (!close || quoteDate >= close[0])) {
        const rate = this.toEur(quote.currency, date);
        if (rate) return { value: quote.price * rate, date: quoteDate, at: quote.at, source: quote.source };
      }
    }
    if (series && close && close[1] > 0) {
      const rate = this.toEur(series.currency, date);
      if (rate) return { value: close[1] * rate, date: close[0], at: null, source: series.source };
    }
    /* Pas encore de cours : le prix de la dernière opération connue, plutôt qu'un zéro */
    const splits = this.splitsOf(asset);
    let last: PriceInfo | null = null;
    for (const m of this.movementsOf(asset.id)) {
      if (m.date > date) break;
      if (m.type !== "income" && m.quantity > 0 && m.amount > 0)
        last = { value: m.amount / (m.quantity * splitFactor(splits, m.date)), date: m.date, at: null, source: "Prix payé" };
    }
    return last;
  }

  quantityAt(asset: Asset, date: IsoDate): number {
    const splits = this.splitsOf(asset);
    let q = 0;
    for (const m of this.movementsOf(asset.id)) {
      if (m.date > date) break;
      if (m.type !== "income") q += (m.type === "buy" ? 1 : -1) * m.quantity * splitFactor(splits, m.date);
    }
    return Math.abs(q) < EPSILON ? 0 : q;
  }

  valueAt(asset: Asset, date: IsoDate): number {
    if (asset.pricing === "market") {
      const q = this.quantityAt(asset, date);
      return q > 0 ? q * (this.priceAt(asset, date)?.value ?? 0) : 0;
    }
    return this.manualValue(asset.id, date);
  }

  /** Suivi à la main : la dernière valeur donnée, plus ce qui a été versé ou retiré depuis. `before` : juste avant ce mouvement. */
  private manualValue(assetId: string, date: IsoDate, before?: string): number {
    const entry = this.perAsset.get(assetId);
    if (!entry) return 0;
    let base: Estimate | null = null;
    for (const e of entry.estimates) if (before ? e.date < date : e.date <= date) base = e;
    let value = base?.value ?? 0;
    for (const m of entry.movements) {
      if (m.date > date || m.id === before) break;
      if (m.type === "income" || (base && m.date <= base.date)) continue;
      value += m.type === "buy" ? m.amount : -m.amount;
    }
    return Math.max(0, value);
  }

  /** Ce que tu as mis de ta poche : achats et frais, moins ce que les ventes t'ont rendu. */
  investedAt(date: IsoDate): number {
    let total = 0;
    for (const m of this.movements) {
      if (m.date > date) break;
      if (m.type === "buy") total += m.amount + m.fees;
      else if (m.type === "sell") total -= m.amount - m.fees;
    }
    return total;
  }

  incomeAt(date: IsoDate): number {
    let total = 0;
    for (const m of this.movements) {
      if (m.date > date) break;
      if (m.type === "income") total += m.amount - m.fees;
    }
    return total;
  }

  totalAt(date: IsoDate): number {
    return this.assets.reduce((sum, a) => sum + this.valueAt(a, date), 0);
  }

  gainAt(date: IsoDate): number {
    return this.totalAt(date) - this.investedAt(date) + this.incomeAt(date);
  }

  state(asset: Asset): AssetState {
    const splits = this.splitsOf(asset);
    let quantity = 0;
    let cost = 0;
    let realized = 0;
    let income = 0;
    for (const m of this.movementsOf(asset.id)) {
      if (m.date > this.today) break;
      if (m.type === "income") income += m.amount - m.fees;
      else if (m.type === "buy") {
        quantity += m.quantity * splitFactor(splits, m.date);
        cost += m.amount + m.fees;
      } else {
        const sold = m.quantity * splitFactor(splits, m.date);
        const held = asset.pricing === "market" ? quantity : this.manualValue(asset.id, m.date, m.id);
        const part = asset.pricing === "market" ? (held > 0 ? sold / held : 1) : this.manualShareSold(asset.id, m, held);
        const removed = cost * Math.min(1, part);
        realized += m.amount - m.fees - removed;
        cost -= removed;
        quantity -= sold;
      }
    }
    if (Math.abs(quantity) < EPSILON) quantity = 0;
    const value = this.valueAt(asset, this.today);
    const gain = value - cost;
    return { asset, quantity, value, cost, gain, gainRatio: cost > 0 ? gain / cost : 0, realized, income, price: this.priceAt(asset, this.today) };
  }

  /** Une vente suivie d'une valeur à zéro le même jour est une vente totale. */
  private manualShareSold(assetId: string, sale: Movement, held: number): number {
    if (this.estimatesOf(assetId).some((e) => e.date === sale.date && e.value === 0)) return 1;
    return held > 0 ? sale.amount / held : 1;
  }

  /** Les actifs encore détenus, du plus gros au plus petit. */
  holdings(): AssetState[] {
    return this.assets
      .map((a) => this.state(a))
      .filter((s) => s.value > 0.005 || s.quantity > 0)
      .sort((a, b) => b.value - a.value);
  }

  pillars(): PerPillar {
    const out: PerPillar = [0, 0, 0, 0];
    for (const a of this.assets) out[PILLARS.indexOf(a.pillar)]! += this.valueAt(a, this.today);
    return out;
  }

  curve(from: IsoDate, maxPoints = 240): CurvePoint[] {
    const days = Math.max(1, Math.round((Date.parse(this.today) - Date.parse(from)) / 86_400_000));
    const step = Math.max(1, Math.ceil(days / maxPoints));
    const out: CurvePoint[] = [];
    for (let back = 0; back <= days; back += step) {
      const date = new Date(Date.parse(this.today) - back * 86_400_000).toISOString().slice(0, 10);
      out.push({ date, value: this.totalAt(date), invested: this.investedAt(date) });
    }
    return out.reverse();
  }

  /** Un résumé par mois, du premier mouvement à aujourd'hui. */
  months(): MonthSummary[] {
    const first = this.firstDate;
    if (!first || first > this.today) return [];
    const out: MonthSummary[] = [];
    let before = 0;
    for (let month = monthOf(first); month <= monthOf(this.today); month = addMonths(month, 1)) {
      const end = endOfMonth(month) > this.today ? this.today : endOfMonth(month);
      let net = 0;
      let sells = 0;
      let income = 0;
      for (const m of this.movements) {
        if (m.date > end || monthOf(m.date) !== month) continue;
        if (m.type === "buy") net += m.amount + m.fees;
        else if (m.type === "sell") {
          net -= m.amount - m.fees;
          sells++;
        } else income += m.amount - m.fees;
      }
      const after = this.gainAt(end);
      out.push({ month, net, sells, income, value: this.totalAt(end), gain: after - before });
      before = after;
    }
    return out;
  }

  /** Ce qui a été versé dans un pilier pendant un mois, ventes déduites. */
  netInPillar(pillar: number, month: string): number {
    let net = 0;
    for (const m of this.movements) {
      if (monthOf(m.date) !== month || m.date > this.today || m.type === "income") continue;
      if (PILLARS.indexOf(this.perAsset.get(m.assetId)!.asset.pillar) === pillar) net += m.type === "buy" ? m.amount + m.fees : -(m.amount - m.fees);
    }
    return net;
  }
}

/** La première date où l'on aurait vendu plus que ce qu'on possède, ou null si tout tient debout. */
export function firstOversold(movements: Movement[], splits: Points = []): IsoDate | null {
  let q = 0;
  for (const m of [...movements].sort(byDate)) {
    if (m.type === "income") continue;
    const n = m.quantity * splitFactor(splits, m.date);
    q += m.type === "buy" ? n : -n;
    if (q < -EPSILON * Math.max(1, n)) return m.date;
  }
  return null;
}

import type { IsoDate } from "@shared/api";
import { addDays, addMonths, daysBetween, endOfMonth, fromIso, monthOf, toIso } from "./dates";
import { PILLARS, type Asset, type Estimate, type Market, type Movement, type PerPillar } from "./types";

/**
 * La règle unique : valeur d'un jour = quantité détenue × clôture × taux de change,
 * avec le dernier cours connu les week-ends. Rien n'est enregistré : corriger un achat ancien corrige toute la courbe.
 */

type Series<K extends IsoDate | number> = readonly (readonly [K, number])[];
type Points = Series<IsoDate>;

/** Le dernier point à cette date, ou à cette heure, ou avant. */
export function lastAt<K extends IsoDate | number>(points: Series<K>, date: K): readonly [K, number] | null {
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
export const splitFactor = (splits: Points, date: IsoDate): number => splits.reduce((f, [d, ratio]) => (d > date ? f * ratio : f), 1);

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

/** Faute de cours, celui de la dernière opération : ce n'est pas le prix du marché. */
export const PAID = "Prix payé";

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
  /** L'heure du point, ou midi quand il vaut pour toute la journée */
  at: number;
  value: number;
  invested: number;
  /** Depuis le premier achat, revenus compris */
  gain: number;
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
    this.movements = this.movements.map((m) => this.fairCost(m));
    for (const m of this.movements) {
      const entry = this.perAsset.get(m.assetId)!;
      if (entry.asset.costUnknown) entry.movements = entry.movements.map((x) => (x.id === m.id ? m : x));
    }
  }

  /** Prix d'achat inconnu d'un actif coté : le premier achat compte au cours de son jour, pour n'inventer aucun gain. */
  private fairCost(m: Movement): Movement {
    const { asset, movements } = this.perAsset.get(m.assetId)!;
    if (!asset.costUnknown || asset.pricing !== "market" || m.id !== movements[0]?.id) return m;
    const price = this.priceAt(asset, this.sinceKnown(asset, m.date));
    return price ? { ...m, amount: price.value * m.quantity * splitFactor(this.splitsOf(asset), m.date) } : m;
  }

  get firstDate(): IsoDate | null {
    return this.movements[0]?.date ?? null;
  }

  /** Les mêmes comptes, pour un pilier ou un placement seulement. */
  only(keep: (asset: Asset) => boolean): Ledger {
    const estimates = [...this.perAsset.values()].flatMap((x) => x.estimates);
    return new Ledger({ assets: this.assets.filter(keep), movements: this.movements, estimates }, this.market, this.today);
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
    let last: PriceInfo | null = null;
    for (const m of this.movementsOf(asset.id)) {
      if (m.date > date) break;
      if (m.type !== "income" && m.quantity > 0 && m.amount > 0)
        last = { value: this.unitPrice(asset, m), date: m.date, at: null, source: PAID };
    }
    return last;
  }

  /** Date d'achat inconnue : on sait seulement qu'il était là le jour où il a été noté. Avant, son cours ne compte pas, et la courbe reste plate. */
  private sinceKnown(asset: Asset, date: IsoDate): IsoDate {
    return asset.dateUnknown && date < asset.createdAt ? asset.createdAt : date;
  }

  /** Le cours à une heure précise, en euros. Sans cours à l'heure, c'est la clôture de la veille. */
  priceAtTime(asset: Asset, at: number): number {
    const date = toIso(new Date(at));
    const quote = asset.instrument ? this.market.quotes.get(asset.instrument) : undefined;
    const recent = asset.instrument ? this.market.recent.get(asset.instrument) : undefined;
    const known = recent ? lastAt(recent.points, at) : null;
    if (quote && at >= quote.at && (!known || known[0] <= quote.at)) return this.priceAt(asset, date)?.value ?? 0;
    const rate = recent ? this.toEur(recent.currency, date) : null;
    const eve = this.priceAt(asset, addDays(date, -1));
    if (known && rate && (!eve || toIso(new Date(known[0])) >= eve.date)) return known[1] * rate;
    return (eve ?? this.priceAt(asset, date))?.value ?? 0;
  }

  /** Ce qu'une part a coûté ou rapporté ce jour-là, en parts d'aujourd'hui. */
  unitPrice(asset: Asset, m: Movement): number {
    return m.quantity > 0 ? m.amount / (m.quantity * splitFactor(this.splitsOf(asset), m.date)) : 0;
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
      return q > 0 ? q * (this.priceAt(asset, this.sinceKnown(asset, date))?.value ?? 0) : 0;
    }
    return this.manualValue(asset.id, date);
  }

  /**
   * Suivi à la main : la dernière valeur donnée, plus ce qui a été versé ou retiré depuis.
   * Entre deux valeurs connues, ce qui a été gagné s'étale jour après jour. `before` : juste avant ce mouvement.
   */
  private manualValue(assetId: string, date: IsoDate, before?: string): number {
    const entry = this.perAsset.get(assetId);
    if (!entry) return 0;
    let base: Estimate | null = null;
    let next: Estimate | null = null;
    for (const e of entry.estimates) {
      if (before ? e.date < date : e.date <= date) base = e;
      else next ??= e;
    }
    const from = base?.date ?? entry.movements[0]?.date;
    if (!from || date < from) return 0;
    let value = base?.value ?? 0;
    let expected = value;
    let passed = false;
    for (const m of entry.movements) {
      passed ||= m.date > date || m.id === before;
      if (passed && (!next || m.date > next.date)) break;
      if (m.type === "income" || (base && m.date <= base.date)) continue;
      const flow = m.type === "buy" ? m.amount : -m.amount;
      expected += flow;
      if (!passed) value += flow;
    }
    if (next) value += (next.value - expected) * (from < next.date ? daysBetween(from, date) / daysBetween(from, next.date) : 1);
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

  feesAt(date: IsoDate): number {
    return this.movements.reduce((total, m) => (m.date <= date ? total + m.fees : total), 0);
  }

  totalAt(date: IsoDate): number {
    return this.assets.reduce((sum, a) => sum + this.valueAt(a, date), 0);
  }

  gainAt(date: IsoDate): number {
    return this.totalAt(date) - this.investedAt(date) + this.incomeAt(date);
  }

  /** Les comptes d'un placement à une date : ce qui reste, ce qu'il a coûté, ce qui a été encaissé. */
  booksOf(asset: Asset, date: IsoDate): Pick<AssetState, "quantity" | "cost" | "realized" | "income"> {
    const splits = this.splitsOf(asset);
    let quantity = 0;
    let cost = 0;
    let realized = 0;
    let income = 0;
    for (const m of this.movementsOf(asset.id)) {
      if (m.date > date) break;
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
    return { quantity: Math.abs(quantity) < EPSILON ? 0 : quantity, cost, realized, income };
  }

  state(asset: Asset): AssetState {
    const books = this.booksOf(asset, this.today);
    const value = this.valueAt(asset, this.today);
    const gain = value - books.cost;
    return { asset, ...books, value, gain, gainRatio: books.cost > 0 ? gain / books.cost : 0, price: this.priceAt(asset, this.today) };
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
      out.push(this.point(date, fromIso(date).getTime(), this.totalAt(date)));
    }
    /* Le jour de départ compte toujours : c'est de là que se mesure la période */
    if (from < out.at(-1)!.date) out.push(this.point(from, fromIso(from).getTime(), this.totalAt(from)));
    return out.reverse();
  }

  /** La même courbe à l'heure près. Un achat compte dès minuit, le jour où il est noté. */
  curveByHour(from: number, now: number, minutes: number): CurvePoint[] {
    const out: CurvePoint[] = [];
    for (let at = from; at < now; at += minutes * 60_000) {
      const date = toIso(new Date(at));
      const live = (a: Asset): boolean => a.pricing === "market" && this.sinceKnown(a, date) === date;
      const value = this.assets.reduce((sum, a) => sum + (live(a) ? Math.max(0, this.quantityAt(a, date)) * this.priceAtTime(a, at) : this.valueAt(a, date)), 0);
      out.push(this.point(date, at, value));
    }
    /* Le dernier point est la valeur affichée partout ailleurs */
    out.push(this.point(this.today, now, this.totalAt(this.today)));
    return out;
  }

  /** Les mêmes versements et retraits, aux mêmes dates, dans un seul autre placement. null : son cours n'est pas connu. */
  inStead(asset: Asset): Ledger | null {
    const splits = this.splitsOf(asset);
    const movements: Movement[] = [];
    let held = 0;
    for (const m of this.movements) {
      if (m.type === "income" || m.date > this.today) continue;
      const each = this.priceAt(asset, m.date)?.value ?? 0;
      if (!(each > 0)) return null;
      /* On ne retire jamais plus que ce qu'il y aurait eu */
      const amount = m.type === "buy" ? m.amount : Math.min(m.amount, held * each);
      if (amount <= 0) continue;
      held += ((m.type === "buy" ? 1 : -1) * amount) / each;
      movements.push({ ...m, assetId: asset.id, amount, quantity: amount / each / splitFactor(splits, m.date) });
    }
    return new Ledger({ assets: [asset], movements, estimates: [] }, this.market, this.today);
  }

  private point(date: IsoDate, at: number, value: number): CurvePoint {
    const invested = this.investedAt(date);
    return { date, at, value, invested, gain: value - invested + this.incomeAt(date) };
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

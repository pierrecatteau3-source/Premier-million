import { MAX_QUOTES } from "@shared/api";
import { addDays } from "@/domain/dates";
import type { Facts, Market, Quote, Rates, Recent, Series } from "@/domain/types";
import type { Api } from "./api";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const QUOTE_AGE = 5 * MINUTE;
const HISTORY_AGE = 12 * HOUR;
const RECENT_AGE = 15 * MINUTE;

/** Ce qu'il faut savoir du marché : chaque actif coté, depuis son premier mouvement. */
export function needs(facts: Pick<Facts, "assets" | "movements">): Map<string, string> {
  const first = new Map<string, string>();
  for (const m of facts.movements) if (!first.has(m.assetId) || m.date < first.get(m.assetId)!) first.set(m.assetId, m.date);
  const out = new Map<string, string>();
  for (const a of facts.assets) {
    const from = first.get(a.id);
    if (a.pricing !== "market" || !a.instrument || !from) continue;
    const known = out.get(a.instrument);
    if (!known || from < known) out.set(a.instrument, from);
  }
  return out;
}

const covers = (known: { from: string } | undefined, from: string): boolean => !!known && known.from <= from;

/** Vrai quand chaque actif coté a sa courbe et son taux de change : avant ça, on ne distribue aucun succès lié à un cours. */
export function isPriced(facts: Pick<Facts, "assets" | "movements">, market: Market, hopeless: ReadonlySet<string>): boolean {
  for (const [instrument, from] of needs(facts)) {
    const series = market.series.get(instrument);
    const quote = market.quotes.get(instrument);
    if (!covers(series, from) && !(hopeless.has(instrument) && quote)) return false;
    for (const currency of [series?.currency, quote?.currency]) if (currency && currency !== "EUR" && !covers(market.rates.get(currency), from)) return false;
  }
  return true;
}

async function each<T>(items: T[], width: number, run: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(width, queue.length) }, async () => { for (let item = queue.shift(); item !== undefined; item = queue.shift()) await run(item); }));
}

export interface Refresh {
  series: Series[];
  quotes: Quote[];
  rates: Rates[];
  /** Actifs dont aucune source n'a pu donner l'historique */
  missing: string[];
  /** Au moins une demande est restée sans réponse : on réessaiera */
  offline: boolean;
}

/** Va chercher seulement ce qui manque ou a vieilli. Ne lève jamais d'erreur : sans réseau, on garde ce qu'on a. */
export async function refresh(facts: Pick<Facts, "assets" | "movements">, market: Market, api: Pick<Api, "quotes" | "history" | "rates">, now = Date.now()): Promise<Refresh> {
  const wanted = needs(facts);
  const out: Refresh = { series: [], quotes: [], rates: [], missing: [], offline: false };
  const fail = (e: unknown): number => {
    const status = e && typeof e === "object" && "status" in e ? Number(e.status) : 0;
    if (status !== 502) out.offline = true;
    return status;
  };

  const stale = [...wanted.keys()].filter((i) => now - (market.quotes.get(i)?.fetchedAt ?? 0) > QUOTE_AGE);
  const chunks = Array.from({ length: Math.ceil(stale.length / MAX_QUOTES) }, (_, i) => stale.slice(i * MAX_QUOTES, (i + 1) * MAX_QUOTES));
  const old = [...wanted].filter(([i, from]) => !covers(market.series.get(i), from) || now - market.series.get(i)!.fetchedAt > HISTORY_AGE);
  await Promise.all([
    each(chunks, 2, async (chunk) => {
      try {
        out.quotes.push(...(await api.quotes(chunk)).map((q) => ({ ...q, fetchedAt: now })));
      } catch (e) {
        fail(e);
      }
    }),
    each(old, 3, async ([instrument, from]) => {
      try {
        const h = await api.history(instrument, from);
        const known = market.series.get(instrument);
        /* Les sources de secours ne connaissent pas les divisions d'actions : on garde celles qu'on sait */
        const splits = h.splits.length ? h.splits : (known?.splits ?? []);
        out.series.push({ instrument, currency: h.currency, source: h.source, points: h.points, splits, from, fetchedAt: now });
      } catch (e) {
        if (fail(e) === 502) out.missing.push(instrument);
      }
    }),
  ]);

  const currencies = new Map<string, string>();
  for (const [instrument, from] of wanted)
    for (const known of [out.series.find((s) => s.instrument === instrument) ?? market.series.get(instrument), out.quotes.find((q) => q.instrument === instrument) ?? market.quotes.get(instrument)])
      if (known && known.currency !== "EUR" && (!currencies.has(known.currency) || from < currencies.get(known.currency)!)) currencies.set(known.currency, from);
  await each([...currencies].filter(([c, from]) => !covers(market.rates.get(c), from) || now - market.rates.get(c)!.fetchedAt > HISTORY_AGE), 3, async ([currency, from]) => {
    try {
      /* Une semaine d'avance : un achat du 1er janvier a besoin du dernier taux de décembre */
      out.rates.push({ currency, points: (await api.rates(currency, addDays(from, -7))).points, from, fetchedAt: now });
    } catch (e) {
      fail(e);
    }
  });
  return out;
}

const NO_PRICE = "Je n'ai pas trouvé son cours. Réessaie dans un instant.";

/** Le cours d'une part en euros, pour un placement pas encore noté. */
export async function priceNow(instrument: string, api: Pick<Api, "quotes" | "rates">, today: string): Promise<number> {
  const quote = (await api.quotes([instrument]))[0];
  if (!quote || !(quote.price > 0)) throw new Error(NO_PRICE);
  if (quote.currency === "EUR") return quote.price;
  const rate = (await api.rates(quote.currency, addDays(today, -10))).points.at(-1)?.[1] ?? 0;
  if (!(rate > 0)) throw new Error(NO_PRICE);
  return quote.price / rate;
}

/** Les cours au quart d'heure, demandés seulement quand une courbe courte s'ouvre. */
export async function fetchRecent(instruments: string[], market: Market, api: Pick<Api, "recent">, now = Date.now()): Promise<Recent[]> {
  const out: Recent[] = [];
  await each(instruments.filter((i) => now - (market.recent.get(i)?.fetchedAt ?? 0) > RECENT_AGE), 4, async (instrument) => {
    try {
      const { currency, points } = await api.recent(instrument);
      out.push({ instrument, currency, points, fetchedAt: now });
    } catch (e) {
      /* Aucune source : on garde ce qu'on sait et on ne redemande pas tout de suite. Sans réseau, on réessaiera */
      const known = market.recent.get(instrument);
      if (e && typeof e === "object" && "status" in e && e.status === 502) out.push({ instrument, currency: known?.currency ?? "EUR", points: known?.points ?? [], fetchedAt: now });
    }
  });
  return out;
}

export function merge(market: Market, r: Refresh): Market {
  return {
    ...market,
    series: r.series.length ? new Map([...market.series, ...r.series.map((s) => [s.instrument, s] as const)]) : market.series,
    quotes: r.quotes.length ? new Map([...market.quotes, ...r.quotes.map((q) => [q.instrument, q] as const)]) : market.quotes,
    rates: r.rates.length ? new Map([...market.rates, ...r.rates.map((x) => [x.currency, x] as const)]) : market.rates,
  };
}

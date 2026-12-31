import { Hono } from "hono";
import { historySchema, quotesSchema, ratesSchema, recentSchema, searchSchema, type PriceHistory, type PriceQuote, type PriceRecent, type RateHistory, type SearchResult } from "@shared/api";
import { parseInstrument, type Instrument } from "@shared/instruments";
import { readBody, UserError, type AppEnv, type Ctx } from "../env";
import { HOUR, MINUTE } from "../security";
import { requireSession } from "../session";
import { cryptoHistory, cryptoQuote, cryptoRecent, findCoins } from "./crypto";
import { daily, getJson } from "./http";
import { goldHistory, goldQuote, goldRecent } from "./gold";
import { justEtfHistory, justEtfQuote } from "./justetf";
import { lsHistory, lsQuote, lsRecent } from "./langschwarz";
import { yahooHistory, yahooQuote, yahooRecent, yahooSearch } from "./yahoo";

/** Essaie les sources l'une après l'autre, dans l'ordre de confiance. */
async function firstOf<T>(...sources: (false | (() => Promise<T | null>))[]): Promise<T | null> {
  for (const source of sources) {
    const found = source ? await source() : null;
    if (found) return found;
  }
  return null;
}

const quoteOf = ({ kind, symbol, isin }: Instrument) =>
  kind === "metal" ? goldQuote() : kind === "crypto" ? cryptoQuote(symbol) : firstOf(() => yahooQuote(symbol), !!isin && (() => justEtfQuote(isin)), !!isin && (() => lsQuote(isin)));
const historyOf = ({ kind, symbol, isin }: Instrument, from: string) =>
  kind === "metal" ? goldHistory(from) : kind === "crypto" ? cryptoHistory(symbol, from) : firstOf(() => yahooHistory(symbol, from), !!isin && (() => justEtfHistory(isin, from)), !!isin && (() => lsHistory(isin, from)));
const recentOf = ({ kind, symbol, isin }: Instrument) =>
  kind === "metal" ? goldRecent() : kind === "crypto" ? cryptoRecent(symbol) : firstOf(() => yahooRecent(symbol), !!isin && (() => lsRecent(isin)));

/**
 * Un cours demandé par dix amis n'est cherché qu'une fois. Le cache ne dit pas qui l'a demandé.
 * Si toutes les sources se taisent, on rend la dernière réponse connue, avec sa date.
 */
async function cached(c: Ctx, key: string, maxAge: number, load: () => Promise<object | null>): Promise<string | null> {
  const row = await c.env.DB.prepare("SELECT body, fetched_at FROM price_cache WHERE key = ?").bind(key).first<{ body: string; fetched_at: number }>();
  if (row && Date.now() - row.fetched_at < maxAge) return row.body;
  const fresh = await load();
  if (!fresh) return row?.body ?? null;
  const body = JSON.stringify(fresh);
  await c.env.DB.prepare("INSERT INTO price_cache (key, body, fetched_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET body = ?2, fetched_at = ?3").bind(key, body, Date.now()).run();
  return body;
}

const json = (body: string): Response => new Response(body, { headers: { "Content-Type": "application/json" } });

/** Chacun demande depuis sa première date d'achat : on arrondit au 1er janvier pour partager le cache. */
const startOfYear = (date: string): string => `${date.slice(0, 4)}-01-01`;

const read = (id: string): Instrument => {
  const instrument = parseInstrument(id);
  if (!instrument) throw new UserError(400, "Instrument inconnu");
  return instrument;
};

/* Tout passe en POST : aucune adresse visitée ne contient un actif */
export const prices = new Hono<AppEnv>();
prices.use(requireSession);

prices.post("/search", async (c) => {
  const { q } = await readBody(c, searchSchema);
  const body = await cached(c, `search:${q.toLowerCase()}`, 24 * HOUR, async () => {
    const coins = findCoins(q);
    const found = (await yahooSearch(q)).filter((r) => !coins.some((o) => o.instrument === r.instrument));
    const all: SearchResult[] = [...coins, ...found].slice(0, 12);
    return all.length ? all : null;
  });
  return json(body ?? "[]");
});

prices.post("/quotes", async (c) => {
  const { instruments } = await readBody(c, quotesSchema);
  const bodies = await Promise.all(
    [...new Set(instruments)].map((id) => {
      const instrument = read(id);
      return cached(c, `quote:${id}`, instrument.kind === "crypto" ? 5 * MINUTE : 15 * MINUTE, async () => {
        const q = await quoteOf(instrument);
        return q && ({ instrument: id, ...q } satisfies PriceQuote);
      });
    }),
  );
  return json(`[${bodies.filter((b) => b !== null).join(",")}]`);
});

prices.post("/history", async (c) => {
  const { instrument: id, from } = await readBody(c, historySchema);
  const instrument = read(id);
  const start = startOfYear(from);
  const body = await cached(c, `history:${start}:${id}`, 12 * HOUR, async () => {
    const h = await historyOf(instrument, start);
    return h && ({ instrument: id, ...h } satisfies PriceHistory);
  });
  if (!body) throw new UserError(502, "Aucune source ne donne ce cours pour l'instant");
  return json(body);
});

prices.post("/recent", async (c) => {
  const { instrument: id } = await readBody(c, recentSchema);
  const instrument = read(id);
  const body = await cached(c, `recent:${id}`, 15 * MINUTE, async () => {
    const r = await recentOf(instrument);
    return r && ({ instrument: id, ...r } satisfies PriceRecent);
  });
  if (!body) throw new UserError(502, "Aucune source ne donne ce cours pour l'instant");
  return json(body);
});

prices.post("/rates", async (c) => {
  const { currency, from } = await readBody(c, ratesSchema);
  const start = startOfYear(from);
  const body = await cached(c, `rates:${start}:${currency}`, 12 * HOUR, async () => {
    const r = await getJson<{ rates?: Record<string, Record<string, number>> }>(`https://api.frankfurter.dev/v1/${start}..?base=EUR&symbols=${currency}`);
    const points = daily(Object.entries(r?.rates ?? {}).map(([d, v]) => [d, v[currency] ?? 0]), start);
    return points.length ? ({ currency, points } satisfies RateHistory) : null;
  });
  if (!body) throw new UserError(502, "Le taux de change ne répond pas pour l'instant");
  return json(body);
});

import type { PriceHistory, PriceQuote, PriceRecent, SearchResult } from "@shared/api";
import { formatInstrument, isIsin } from "@shared/instruments";
import { daily, getJson, inUnits, isoOf, isPrice, quarters, recentStart } from "./http";

const BASE = "https://query1.finance.yahoo.com";

interface Chart {
  chart?: {
    result?: {
      meta?: { currency?: string; regularMarketPrice?: number; regularMarketTime?: number; gmtoffset?: number };
      timestamp?: number[];
      events?: { splits?: Record<string, { date: number; numerator: number; denominator: number }> };
      indicators?: { quote?: { close?: (number | null)[] }[] };
    }[];
  };
}

const chart = async (symbol: string, query: string, interval = "1d") => (await getJson<Chart>(`${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${interval}&${query}`))?.chart?.result?.[0];

export async function yahooQuote(symbol: string): Promise<Omit<PriceQuote, "instrument"> | null> {
  const meta = (await chart(symbol, "range=1d"))?.meta;
  if (!meta?.currency || !isPrice(meta.regularMarketPrice) || !meta.regularMarketTime) return null;
  const { currency, divide } = inUnits(meta.currency);
  return { price: meta.regularMarketPrice / divide, currency, at: meta.regularMarketTime * 1000, source: "Yahoo" };
}

export async function yahooHistory(symbol: string, from: string): Promise<Omit<PriceHistory, "instrument"> | null> {
  const start = Math.floor(Date.parse(from) / 1000) - 7 * 86_400;
  const r = await chart(symbol, `period1=${start}&period2=${Math.floor(Date.now() / 1000) + 86_400}&events=split`);
  const closes = r?.indicators?.quote?.[0]?.close;
  if (!r?.meta?.currency || !r.timestamp || !closes) return null;
  const { currency, divide } = inUnits(r.meta.currency);
  const offset = r.meta.gmtoffset ?? 0;
  const day = (seconds: number): string => isoOf((seconds + offset) * 1000);
  const points = daily(r.timestamp.map((t, i) => [day(t), (closes[i] ?? 0) / divide]), "1900-01-01");
  if (!points.length) return null;
  const splits = Object.values(r.events?.splits ?? {}).filter((s) => isPrice(s.numerator) && isPrice(s.denominator)).map((s): [string, number] => [day(s.date), s.numerator / s.denominator]);
  return { currency, source: "Yahoo", points, splits: splits.sort(([a], [b]) => (a < b ? -1 : 1)) };
}

export async function yahooRecent(symbol: string): Promise<Omit<PriceRecent, "instrument"> | null> {
  const r = await chart(symbol, `period1=${Math.floor(recentStart() / 1000)}&period2=${Math.floor(Date.now() / 1000)}`, "15m");
  const closes = r?.indicators?.quote?.[0]?.close;
  if (!r?.meta?.currency || !r.timestamp || !closes) return null;
  const { currency, divide } = inUnits(r.meta.currency);
  const points = quarters(r.timestamp.map((t, i) => [t * 1000, (closes[i] ?? 0) / divide]));
  return points.length ? { currency, source: "Yahoo", points } : null;
}

const KINDS: Record<string, SearchResult["kind"]> = { ETF: "fund", MUTUALFUND: "fund", EQUITY: "stock", CRYPTOCURRENCY: "crypto" };

export async function yahooSearch(q: string): Promise<SearchResult[]> {
  const found = await getJson<{ quotes?: { symbol?: string; quoteType?: string; longname?: string; shortname?: string; exchDisp?: string }[] }>(`${BASE}/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0`);
  const isin = isIsin(q) ? q.trim().toUpperCase() : undefined;
  const out: SearchResult[] = [];
  for (const r of found?.quotes ?? []) {
    const kind = KINDS[r.quoteType ?? ""];
    if (!kind || !r.symbol) continue;
    const name = (r.longname ?? r.shortname ?? r.symbol).trim();
    if (kind === "crypto") {
      /* Yahoo écrit BTC-USD, BTC-EUR, ou SUI20947-USD quand deux cryptos portent le même nom */
      const symbol = r.symbol.split("-")[0]!.replace(/\d{4,}$/, "");
      if (!symbol || out.some((o) => o.symbol === symbol && o.kind === "crypto")) continue;
      out.push({ instrument: formatInstrument({ kind: "crypto", symbol }), name: name.replace(/ (USD|EUR)$/, ""), symbol, kind, place: "Crypto" });
    } else out.push({ instrument: formatInstrument({ kind: "equity", symbol: r.symbol, ...(isin ? { isin } : {}) }), name, symbol: r.symbol, kind, place: r.exchDisp ?? "" });
  }
  return out;
}

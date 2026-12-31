import type { PriceHistory, PriceQuote, PriceRecent } from "@shared/api";
import { daily, getJson, isoOf, isPrice, quarters } from "./http";

/** Secours pour les cryptos absentes de Binance et de Yahoo, comme Vision (VSN). En euros, sans compte. */
const BASE = "https://api.kraken.com/0/public";

export async function krakenQuote(symbol: string): Promise<Omit<PriceQuote, "instrument"> | null> {
  const r = await getJson<{ result?: Record<string, { c?: string[] }> }>(`${BASE}/Ticker?pair=${symbol}EUR`);
  const price = Number(Object.values(r?.result ?? {})[0]?.c?.[0]);
  return isPrice(price) ? { price, currency: "EUR", at: Date.now(), source: "Kraken" } : null;
}

type Candle = [number, string, string, string, string];

async function candles(symbol: string, minutes: number): Promise<Candle[]> {
  const r = await getJson<{ result?: Record<string, unknown> }>(`${BASE}/OHLC?pair=${symbol}EUR&interval=${minutes}`);
  const rows = Object.entries(r?.result ?? {}).find(([name]) => name !== "last")?.[1];
  return Array.isArray(rows) ? (rows as Candle[]) : [];
}

/** Kraken remonte à 720 jours au plus. */
export async function krakenHistory(symbol: string, from: string): Promise<Omit<PriceHistory, "instrument"> | null> {
  const points = daily((await candles(symbol, 1440)).map((x) => [isoOf(x[0] * 1000), Number(x[4])]), from);
  return points.length ? { currency: "EUR", source: "Kraken", points, splits: [] } : null;
}

export async function krakenRecent(symbol: string): Promise<Omit<PriceRecent, "instrument"> | null> {
  const points = quarters((await candles(symbol, 15)).map((x) => [x[0] * 1000, Number(x[4])]));
  return points.length ? { currency: "EUR", source: "Kraken", points } : null;
}

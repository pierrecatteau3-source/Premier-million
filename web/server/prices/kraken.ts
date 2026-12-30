import type { PriceHistory, PriceQuote } from "@shared/api";
import { daily, getJson, isoOf, isPrice } from "./http";

/** Secours pour les cryptos absentes de Binance et de Yahoo, comme Vision (VSN). En euros, sans compte. */
const BASE = "https://api.kraken.com/0/public";

export async function krakenQuote(symbol: string): Promise<Omit<PriceQuote, "instrument"> | null> {
  const r = await getJson<{ result?: Record<string, { c?: string[] }> }>(`${BASE}/Ticker?pair=${symbol}EUR`);
  const price = Number(Object.values(r?.result ?? {})[0]?.c?.[0]);
  return isPrice(price) ? { price, currency: "EUR", at: Date.now(), source: "Kraken" } : null;
}

/** Kraken remonte à 720 jours au plus. */
export async function krakenHistory(symbol: string, from: string): Promise<Omit<PriceHistory, "instrument"> | null> {
  const r = await getJson<{ result?: Record<string, unknown> }>(`${BASE}/OHLC?pair=${symbol}EUR&interval=1440`);
  const rows = Object.entries(r?.result ?? {}).find(([name]) => name !== "last")?.[1];
  const points = daily(Array.isArray(rows) ? (rows as [number, string, string, string, string][]).map((x) => [isoOf(x[0] * 1000), Number(x[4])]) : [], from);
  return points.length ? { currency: "EUR", source: "Kraken", points, splits: [] } : null;
}

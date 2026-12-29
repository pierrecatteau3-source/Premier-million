import type { PriceHistory, PriceQuote } from "@shared/api";
import { daily, getJson, isoOf, isPrice } from "./http";

/** Secours pour les ETF, par ISIN. */
const BASE = "https://www.justetf.com/api/etfs";

export async function justEtfQuote(isin: string): Promise<Omit<PriceQuote, "instrument"> | null> {
  const r = await getJson<{ latestQuote?: { raw?: number }; latestQuoteDate?: string }>(`${BASE}/${isin}/quote?locale=fr&currency=EUR`);
  const at = Date.parse(`${r?.latestQuoteDate}T17:30:00Z`);
  return isPrice(r?.latestQuote?.raw) && at ? { price: r.latestQuote.raw, currency: "EUR", at: Math.min(at, Date.now()), source: "justETF" } : null;
}

export async function justEtfHistory(isin: string, from: string): Promise<Omit<PriceHistory, "instrument"> | null> {
  const query = `locale=fr&currency=EUR&valuesType=MARKET_VALUE&reduceData=false&includeDividends=false&features=DIVIDENDS&dateFrom=${from}&dateTo=${isoOf(Date.now())}`;
  const r = await getJson<{ series?: { date: string; value: { raw: number } }[] }>(`${BASE}/${isin}/performance-chart?${query}`);
  const points = daily((r?.series ?? []).map((p) => [p.date, p.value.raw]), from);
  return points.length ? { currency: "EUR", source: "justETF", points, splits: [] } : null;
}

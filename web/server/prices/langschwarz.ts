import type { PriceHistory, PriceQuote, PriceRecent } from "@shared/api";
import { daily, getJson, isoOf, isPrice, quarters } from "./http";

/** Secours pour les actions et les ETF, par ISIN : la place de Lang & Schwarz, en euros. */
const BASE = "https://www.ls-tc.de/_rpc/json";

type Point = [number, number];

async function series(isin: string, name: "intraday" | "history"): Promise<Point[]> {
  const found = await getJson<{ isin?: string; instrumentId?: number }[]>(`${BASE}/.lstc/instrument/search/main?q=${isin}&localeId=2`);
  const id = found?.find((r) => r.isin === isin)?.instrumentId;
  if (!id) return [];
  const r = await getJson<{ series?: Record<string, { data?: Point[] }> }>(`${BASE}/instrument/chart/dataForInstrument?container=chart1&instrumentId=${id}&marketId=1&quotetype=mid&series=${name}&localeId=2`);
  return r?.series?.[name]?.data ?? [];
}

export async function lsQuote(isin: string): Promise<Omit<PriceQuote, "instrument"> | null> {
  const last = (await series(isin, "history")).at(-1);
  return last && isPrice(last[1]) ? { price: last[1], currency: "EUR", at: last[0], source: "Lang & Schwarz" } : null;
}

export async function lsHistory(isin: string, from: string): Promise<Omit<PriceHistory, "instrument"> | null> {
  const points = daily((await series(isin, "history")).map(([ms, v]) => [isoOf(ms), v]), from);
  return points.length ? { currency: "EUR", source: "Lang & Schwarz", points, splits: [] } : null;
}

/** La journée en cours seulement : les jours d'avant se lisent à la clôture. */
export async function lsRecent(isin: string): Promise<Omit<PriceRecent, "instrument"> | null> {
  const points = quarters(await series(isin, "intraday"));
  return points.length ? { currency: "EUR", source: "Lang & Schwarz", points } : null;
}

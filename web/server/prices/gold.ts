import type { PriceHistory, PriceQuote, PriceRecent } from "@shared/api";
import { yahooHistory, yahooQuote, yahooRecent } from "./yahoo";

/** L'or se cote en dollars l'once, à New York. L'appli le compte au gramme. */
const SYMBOL = "GC=F";
const GRAMS = 31.1034768;
const toGram = (ounce: number): number => Number((ounce / GRAMS).toPrecision(9));

export async function goldQuote(): Promise<Omit<PriceQuote, "instrument"> | null> {
  const q = await yahooQuote(SYMBOL);
  return q && { ...q, price: toGram(q.price) };
}

export async function goldHistory(from: string): Promise<Omit<PriceHistory, "instrument"> | null> {
  const h = await yahooHistory(SYMBOL, from);
  return h && { ...h, points: h.points.map(([date, value]): [string, number] => [date, toGram(value)]) };
}

export async function goldRecent(): Promise<Omit<PriceRecent, "instrument"> | null> {
  const r = await yahooRecent(SYMBOL);
  return r && { ...r, points: r.points.map(([at, value]): [number, number] => [at, toGram(value)]) };
}

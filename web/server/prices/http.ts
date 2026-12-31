const AGENT = "Mozilla/5.0 (compatible; PremierMillion/2.0)";
const TIMEOUT = 7_000;

/** Interroge une source. null si elle refuse, tarde ou répond autre chose que du JSON : à l'appelant d'essayer la suivante. */
export async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT) });
    if (res.ok) return (await res.json()) as T;
    await res.body?.cancel();
    return null;
  } catch {
    return null;
  }
}

export const isPrice = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
export const isoOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** Certaines places cotent en centimes. */
const CENTS: Record<string, string> = { GBp: "GBP", GBX: "GBP", ILA: "ILS", ZAc: "ZAR" };
export const inUnits = (currency: string): { currency: string; divide: number } => (CENTS[currency] ? { currency: CENTS[currency], divide: 100 } : { currency, divide: 1 });

/** De quoi couvrir sept jours, plus la veille. */
export const RECENT_DAYS = 8;
export const recentStart = (): number => Date.now() - RECENT_DAYS * 86_400_000;

/** Les points au quart d'heure, dans l'ordre, sans les trous. */
export const quarters = (points: [number, number][]): [number, number][] =>
  points.filter(([at, value]) => at >= recentStart() && isPrice(value)).map(([at, value]): [number, number] => [at, Number(value.toPrecision(9))]).sort(([a], [b]) => a - b);

/** Un point par jour, dans l'ordre, le dernier de la journée l'emporte. */
export function daily(points: Iterable<[string, number]>, from: string): [string, number][] {
  const days = new Map<string, number>();
  for (const [date, value] of points) if (date >= from && isPrice(value)) days.set(date, Number(value.toPrecision(9)));
  return [...days].sort(([a], [b]) => (a < b ? -1 : 1));
}

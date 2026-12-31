/** Un instrument coté, écrit « equity:CW8.PA:LU1681043599 », « crypto:BTC » ou « metal:XAU » (l'or, au gramme). L'ISIN sert aux sources de secours. */
export interface Instrument {
  kind: "equity" | "crypto" | "metal";
  symbol: string;
  isin?: string;
}

const SYMBOL = /^[A-Z0-9][A-Z0-9.^=&-]{0,19}$/;
const ISIN = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;

export const isIsin = (text: string): boolean => ISIN.test(text.trim().toUpperCase());

export function parseInstrument(id: string): Instrument | null {
  const [kind, symbol, isin, ...rest] = id.split(":");
  if (rest.length || !symbol || !SYMBOL.test(symbol)) return null;
  if (kind === "crypto") return isin === undefined ? { kind, symbol } : null;
  if (kind === "metal") return isin === undefined && symbol === "XAU" ? { kind, symbol } : null;
  if (kind !== "equity" || (isin !== undefined && !ISIN.test(isin))) return null;
  return isin ? { kind, symbol, isin } : { kind, symbol };
}

export function formatInstrument({ kind, symbol, isin }: Instrument): string {
  return isin ? `${kind}:${symbol}:${isin}` : `${kind}:${symbol}`;
}

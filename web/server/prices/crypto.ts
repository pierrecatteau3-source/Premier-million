import type { PriceHistory, PriceQuote, PriceRecent, SearchResult } from "@shared/api";
import { daily, getJson, isoOf, isPrice, quarters, recentStart } from "./http";
import { krakenHistory, krakenQuote, krakenRecent } from "./kraken";
import { yahooHistory, yahooQuote, yahooRecent } from "./yahoo";

const BASE = "https://data-api.binance.vision/api/v3";
const PAGE = 1000;
const DAY = 86_400_000;

/** Les cryptos courantes, trouvées même quand la recherche de Yahoo ne répond pas. */
const COINS: Record<string, string> = {
  BTC: "Bitcoin", ETH: "Ethereum", SOL: "Solana", BNB: "BNB", XRP: "XRP", ADA: "Cardano", DOGE: "Dogecoin", AVAX: "Avalanche", DOT: "Polkadot", LINK: "Chainlink",
  POL: "Polygon", LTC: "Litecoin", BCH: "Bitcoin Cash", ATOM: "Cosmos", UNI: "Uniswap", XLM: "Stellar", ETC: "Ethereum Classic", NEAR: "NEAR Protocol", ALGO: "Algorand", AAVE: "Aave",
  TRX: "TRON", SHIB: "Shiba Inu", PEPE: "Pepe", ARB: "Arbitrum", OP: "Optimism", SUI: "Sui", APT: "Aptos", TON: "Toncoin", HBAR: "Hedera", ICP: "Internet Computer",
  FIL: "Filecoin", INJ: "Injective", RENDER: "Render", TAO: "Bittensor", VET: "VeChain", XTZ: "Tezos", BEST: "Bitpanda Ecosystem Token", USDC: "USD Coin", USDT: "Tether",
};

export function findCoins(q: string): SearchResult[] {
  const s = q.trim().toLowerCase();
  return Object.entries(COINS)
    .filter(([symbol, name]) => symbol.toLowerCase() === s || name.toLowerCase().startsWith(s))
    .map(([symbol, name]) => ({ instrument: `crypto:${symbol}`, name, symbol, kind: "crypto", place: "Crypto" }));
}

const ticker = async (pair: string): Promise<number | null> => {
  const n = Number((await getJson<{ price?: string }>(`${BASE}/ticker/price?symbol=${pair}`))?.price);
  return isPrice(n) ? n : null;
};

export async function cryptoQuote(symbol: string): Promise<Omit<PriceQuote, "instrument"> | null> {
  if (symbol === "USDT") return { price: 1, currency: "USD", at: Date.now(), source: "Parité" };
  const euros = await ticker(`${symbol}EUR`);
  if (euros) return { price: euros, currency: "EUR", at: Date.now(), source: "Binance" };
  const [dollars, rate] = await Promise.all([ticker(`${symbol}USDT`), ticker("EURUSDT")]);
  if (dollars && rate) return { price: dollars / rate, currency: "EUR", at: Date.now(), source: "Binance" };
  return (await yahooQuote(`${symbol}-EUR`)) ?? (await krakenQuote(symbol)) ?? bitpandaQuote(symbol);
}

/** BitPanda publie ses cours sans compte, jusqu'au 31 janvier 2027. À retirer ensuite. */
async function bitpandaQuote(symbol: string): Promise<Omit<PriceQuote, "instrument"> | null> {
  const price = Number((await getJson<Record<string, { EUR?: string }>>("https://api.bitpanda.com/v1/ticker"))?.[symbol]?.EUR);
  return isPrice(price) ? { price, currency: "EUR", at: Date.now(), source: "BitPanda" } : null;
}

const otherHistory = async (symbol: string, from: string) => (await yahooHistory(`${symbol}-EUR`, from)) ?? krakenHistory(symbol, from);

export async function cryptoHistory(symbol: string, from: string): Promise<Omit<PriceHistory, "instrument"> | null> {
  if (symbol === "USDT") return { currency: "USD", source: "Parité", points: [[from, 1]], splits: [] };
  const points: [string, number][] = [];
  /* Six pages de mille jours : de quoi couvrir seize ans */
  for (let start = Date.parse(from), page = 0; page < 6 && start < Date.now(); page++) {
    const rows = await getJson<[number, string, string, string, string][]>(`${BASE}/klines?symbol=${symbol}USDT&interval=1d&startTime=${start}&limit=${PAGE}`);
    /* Une page manquante laisserait un trou dans la courbe : mieux vaut l'autre source */
    if (!rows) return otherHistory(symbol, from);
    for (const r of rows) points.push([isoOf(r[0]), Number(r[4])]);
    if (rows.length < PAGE) break;
    start = rows.at(-1)![0] + DAY;
  }
  /* 1 USDT est compté pour 1 dollar, puis converti au taux de la BCE */
  return points.length ? { currency: "USD", source: "Binance", points: daily(points, from), splits: [] } : otherHistory(symbol, from);
}

type Kline = [number, string, string, string, string];
const lately = async (pair: string): Promise<[number, number][]> =>
  quarters(((await getJson<Kline[]>(`${BASE}/klines?symbol=${pair}&interval=15m&startTime=${recentStart()}&limit=${PAGE}`)) ?? []).map((r) => [r[0], Number(r[4])]));

/** Toujours en euros, comme le cours du jour : un taux de change figé ferait un faux saut au bout de la courbe. */
export async function cryptoRecent(symbol: string): Promise<Omit<PriceRecent, "instrument"> | null> {
  if (symbol === "USDT") return null;
  const euros = await lately(`${symbol}EUR`);
  if (euros.length) return { currency: "EUR", source: "Binance", points: euros };
  const [dollars, rates] = await Promise.all([lately(`${symbol}USDT`), lately("EURUSDT")]);
  const rateAt = new Map(rates);
  const points = quarters(dollars.map(([at, v]) => [at, v / (rateAt.get(at) ?? 0)]));
  return points.length ? { currency: "EUR", source: "Binance", points } : ((await yahooRecent(`${symbol}-EUR`)) ?? krakenRecent(symbol));
}

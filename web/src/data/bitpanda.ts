import type { Asset, Facts, Movement } from "@/domain/types";
import { toIso } from "@/domain/dates";

/**
 * Import BitPanda, directement de ton appareil à BitPanda : la clé ne passe pas par notre serveur et n'est jamais enregistrée.
 * On prend les achats et les ventes de cryptos. Relancer l'import ne crée pas de doublon.
 */
const BASE = "https://api.bitpanda.com/v1";
const MAX_PAGES = 60;

export class BitpandaError extends Error {}

interface Wallet {
  attributes?: { cryptocoin_id?: string; cryptocoin_symbol?: string; name?: string };
}
export interface Trade {
  id: string;
  attributes?: {
    status?: string;
    type?: string;
    cryptocoin_id?: string;
    amount_fiat?: string;
    amount_cryptocoin?: string;
    fiat_to_eur_rate?: string;
    time?: { date_iso8601?: string };
  };
}

async function ask<T>(path: string, key: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { headers: { "X-Api-Key": key }, credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new BitpandaError("BitPanda ne répond pas. Vérifie ta connexion et réessaie.");
  }
  if (res.status === 401 || res.status === 403) throw new BitpandaError("BitPanda refuse cette clé. Il lui faut les droits « Solde » et « Trading », et elle doit être confirmée par e-mail.");
  if (res.status === 429) throw new BitpandaError("BitPanda demande de patienter. Réessaie dans quelques minutes.");
  if (!res.ok) throw new BitpandaError(`BitPanda a répondu une erreur (${res.status}).`);
  return (await res.json()) as T;
}

export async function fetchTrades(key: string): Promise<{ trades: Trade[]; coins: Map<string, { symbol: string; name: string }> }> {
  const wallets = await ask<{ data?: Wallet[] }>("/wallets?page_size=500", key);
  const coins = new Map<string, { symbol: string; name: string }>();
  for (const { attributes: a } of wallets.data ?? []) if (a?.cryptocoin_id && a.cryptocoin_symbol) coins.set(a.cryptocoin_id, { symbol: a.cryptocoin_symbol.toUpperCase(), name: a.name?.replace(/ Wallet$/i, "").trim() || a.cryptocoin_symbol });
  const trades: Trade[] = [];
  let cursor = "";
  for (let page = 0; page < MAX_PAGES; page++) {
    const r = await ask<{ data?: Trade[]; meta?: { next_cursor?: string | null } }>(`/trades?page_size=100${cursor && `&cursor=${encodeURIComponent(cursor)}`}`, key);
    trades.push(...(r.data ?? []));
    cursor = r.meta?.next_cursor ?? "";
    if (!cursor || !r.data?.length) return { trades, coins };
  }
  throw new BitpandaError("Ton historique BitPanda est trop long pour être lu en une fois.");
}

export interface ImportResult {
  facts: Facts;
  added: number;
  known: number;
  skipped: number;
}

/** Range les ordres dans le portefeuille. Un ordre inachevé, un échange ou une crypto inconnue est laissé de côté, et compté. */
export function addTrades(facts: Facts, trades: Trade[], coins: Map<string, { symbol: string; name: string }>, today: string, newId: () => string = () => crypto.randomUUID()): ImportResult {
  const seen = new Set(facts.movements.map((m) => m.externalId).filter(Boolean));
  const assets = [...facts.assets];
  const movements: Movement[] = [];
  let known = 0;
  let skipped = 0;
  for (const { id, attributes: a } of trades) {
    const externalId = `bitpanda:${id}`;
    if (seen.has(externalId)) {
      known++;
      continue;
    }
    seen.add(externalId);
    const coin = coins.get(a?.cryptocoin_id ?? "");
    const type = a?.type === "buy" || a?.type === "sell" ? a.type : null;
    const quantity = Number(a?.amount_cryptocoin);
    const amount = Number(a?.amount_fiat) * Number(a?.fiat_to_eur_rate ?? 1);
    const when = new Date(a?.time?.date_iso8601 ?? "");
    if (a?.status !== "finished" || !coin || !type || !(quantity > 0) || !(amount > 0) || Number.isNaN(when.getTime()) || !/^[A-Z0-9]{1,20}$/.test(coin.symbol)) {
      skipped++;
      continue;
    }
    const instrument = `crypto:${coin.symbol}`;
    let asset = assets.find((x) => x.instrument === instrument);
    if (!asset) assets.push((asset = { id: newId(), name: coin.name, pillar: "crypto", kind: "crypto", pricing: "market", instrument, createdAt: today } satisfies Asset));
    movements.push({ id: newId(), assetId: asset.id, type, date: toIso(when), quantity, amount: Math.round(amount * 100) / 100, fees: 0, externalId });
  }
  return { facts: { ...facts, assets, movements: [...facts.movements, ...movements] }, added: movements.length, known, skipped };
}

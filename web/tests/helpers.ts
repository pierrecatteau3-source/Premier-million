import type { IsoDate } from "@shared/api";
import { DEFAULT_TARGETS, emptyProgress, type Asset, type Estimate, type Facts, type Market, type Movement, type Profile, type Quote, type Rates, type Recent, type Series } from "@/domain/types";
import { Ledger } from "@/domain/valuation";
import { buildContext, type Context } from "@/domain/achievements";

let n = 0;
const id = (): string => `x${String(++n).padStart(4, "0")}`;

export const asset = (o: Partial<Asset> = {}): Asset => ({ id: id(), name: "Actif", pillar: "stocks", kind: "fund", pricing: "market", instrument: "equity:CW8.PA", createdAt: "2024-01-01", ...o });
export const manual = (o: Partial<Asset> = {}): Asset => ({ id: id(), name: "Appartement", pillar: "realEstate", kind: "home", pricing: "manual", createdAt: "2024-01-01", ...o });
const movement = (type: Movement["type"]) => (a: Asset, date: IsoDate, amount: number, quantity = 0, o: Partial<Movement> = {}): Movement => ({ id: id(), assetId: a.id, type, date, quantity, amount, fees: 0, ...o });
export const buy = movement("buy");
export const sell = movement("sell");
export const income = movement("income");
export const estimate = (a: Asset, date: IsoDate, value: number): Estimate => ({ id: id(), assetId: a.id, date, value });
export const series = (instrument: string, points: [IsoDate, number][], o: Partial<Series> = {}): Series => ({ instrument, currency: "EUR", source: "Test", points, splits: [], from: points[0]?.[0] ?? "2024-01-01", fetchedAt: 0, ...o });
export const quote = (instrument: string, price: number, at: IsoDate, currency = "EUR"): Quote => ({ instrument, price, currency, at: new Date(`${at}T12:00:00`).getTime(), source: "Test", fetchedAt: 0 });

export const market = (o: { series?: Series[]; quotes?: Quote[]; rates?: Rates[]; recent?: Recent[] } = {}): Market => ({
  series: new Map((o.series ?? []).map((s) => [s.instrument, s])),
  quotes: new Map((o.quotes ?? []).map((q) => [q.instrument, q])),
  rates: new Map((o.rates ?? []).map((r) => [r.currency, r])),
  recent: new Map((o.recent ?? []).map((r) => [r.instrument, r])),
});

export const profile = (o: Partial<Profile> = {}): Profile => ({ goal: 1e6, monthlySaving: 0, savingDay: 0, birthYear: 0, emergencyFund: 0, monthlyExpenses: 0, targets: DEFAULT_TARGETS, targetsChosen: false, createdAt: "2026-12-01", ...o });
export const facts = (o: Partial<Facts> = {}): Facts => ({ assets: [], movements: [], estimates: [], decisions: [], profile: profile(), progress: emptyProgress(), ...o });

export const ledger = (f: Partial<Facts>, m: Market = market(), today: IsoDate = "2026-12-29"): Ledger => new Ledger(facts(f), m, today);
export const context = (f: Partial<Facts> = {}, m: Market = market(), today: IsoDate = "2026-12-29", worn = 0, decorated = 0): Context => {
  const full = facts(f);
  return buildContext(full, new Ledger(full, m, today), worn, decorated);
};

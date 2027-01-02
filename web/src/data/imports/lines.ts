import type { SearchResult } from "@shared/api";
import { formatInstrument, isIsin, parseInstrument } from "@shared/instruments";
import { daysBetween, isIsoDate } from "@/domain/dates";
import { sum } from "@/domain/analysis";
import { pillarOfListed } from "@/domain/noted";
import type { Asset, AssetKind, Facts, Movement } from "@/domain/types";
import { firstOversold } from "@/domain/valuation";

/** Une opération lue dans un fichier, pas encore rangée. */
export interface Line {
  /** Numéro chez le courtier : il évite d'importer deux fois */
  id: string;
  type: Movement["type"];
  date: string;
  /** Ce qui désigne le placement : un ISIN, un symbole de cotation ou un symbole de crypto */
  code: string;
  crypto: boolean;
  name: string;
  quantity: number;
  /** En euros, hors frais */
  amount: number;
  fees: number;
}

export interface Parsed {
  source: string;
  lines: Line[];
  /** Ce qui n'est pas repris, avec la raison */
  skipped: Map<string, number>;
}

/** « 1 234,50 », « 1,234.50 » ou « -12.3 » */
export function numberOf(text: string): number {
  let s = text.replace(/[\s\u202f\u00a0€]/g, "").replace(/^−/, "-");
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  return s && Number.isFinite(Number(s)) ? Number(s) : 0;
}

/** Une date écrite en toutes lettres, à la française, ou en numéro de jour Excel. Vide si elle est illisible. */
export function dateOf(text: string): string {
  const s = text.trim();
  if (/^\d+(\.\d+)?$/.test(s)) {
    const day = Number(s);
    return day > 20_000 && day < 80_000 ? new Date(Math.floor(day - 25_569) * 86_400_000).toISOString().slice(0, 10) : "";
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)?.[0] ?? "";
  const [, d, m, y] = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/.exec(s) ?? [];
  const date = iso || (y ? `${y}-${m!.padStart(2, "0")}-${d!.padStart(2, "0")}` : "");
  return isIsoDate(date) ? date : "";
}

export const cents = (n: number): number => Math.round(n * 100) / 100;

/** Le placement trouvé pour un code. */
export interface Found {
  instrument: string;
  name: string;
  kind: AssetKind;
}

export interface Placement {
  code: string;
  name: string;
  crypto: boolean;
  lines: Line[];
}

export function placementsOf(lines: Line[]): Placement[] {
  const map = new Map<string, Placement>();
  for (const l of lines) {
    const p = map.get(l.code);
    if (p) p.lines.push(l);
    else map.set(l.code, { code: l.code, name: l.name, crypto: l.crypto, lines: [l] });
  }
  return [...map.values()];
}

/* À prix égal, la place où la plupart des Français achètent */
const PLACES = [".PA", ".DE", ".AS", ".BR", ".MI", ".MC", ".LS"];
const rank = (symbol: string): number => {
  const i = PLACES.findIndex((p) => symbol.endsWith(p));
  return i < 0 ? PLACES.length : i;
};

/** Cherche le nom et le cours de chaque placement. Un code inconnu est gardé tel quel : il comptera au prix payé. */
export async function find(p: Placement, search: (q: string) => Promise<SearchResult[]>): Promise<Found | null> {
  const isin = isIsin(p.code);
  const results = (await search(p.code)).filter((r) => (r.kind === "crypto") === p.crypto);
  const best = isin ? [...results].sort((a, b) => rank(a.symbol) - rank(b.symbol))[0] : results.find((r) => r.symbol === p.code);
  if (best) return { instrument: best.instrument, name: best.name, kind: best.kind };
  const instrument = formatInstrument({ kind: p.crypto ? "crypto" : "equity", symbol: p.code, ...(isin ? { isin: p.code } : {}) });
  return parseInstrument(instrument) ? { instrument, name: p.name, kind: p.crypto ? "crypto" : "stock" } : null;
}

/** Le même placement, déjà sur l'île. */
export function sameAsset(assets: Asset[], instrument: string): Asset | undefined {
  const a = parseInstrument(instrument);
  return assets.find((x) => {
    const b = x.instrument ? parseInstrument(x.instrument) : null;
    return !!a && !!b && a.kind === b.kind && (a.symbol === b.symbol || (!!a.isin && a.isin === b.isin));
  });
}

/** Le premier jour où l'on aurait vendu plus que ce qu'on avait : il manque des achats dans le fichier. */
export const missingBuys = (lines: Line[], before: Movement[] = []): string | null =>
  firstOversold([...before, ...lines.map((l): Movement => ({ id: l.id, assetId: "", type: l.type, date: l.date, quantity: l.quantity, amount: l.amount, fees: l.fees }))], []);

/** Bitpanda numérote autrement ses ordres dans son fichier et par clé : ceux déjà pris par clé se reconnaissent à leur contenu. */
const twinsOf = (facts: Facts, source: string, instrument: string): Movement[] => {
  const mine = sameAsset(facts.assets, instrument);
  return facts.movements.filter((m) => m.assetId === mine?.id && m.externalId?.startsWith(`${source}:`));
};

/** Un ordre part quelques jours après le versement, et n'achète que des parts entières : le montant noté à la main est proche, rarement égal. */
const SAME_DAYS = 7;
const SAME_AMOUNT = 0.25;

/** « J'ai versé », puis le fichier du courtier arrive : c'est le même achat. Celui du fichier est exact, il prend la place. */
function handTwins(mine: Movement[], lines: Line[]): Movement[] {
  const left = lines.filter((l) => l.type !== "income");
  return mine.filter((m) => {
    if (m.externalId || m.type === "income") return false;
    const off = (amount: number): number => Math.abs(amount - m.amount) / m.amount;
    const near = left.filter((l) => l.type === m.type && Math.abs(daysBetween(m.date, l.date)) <= SAME_DAYS).sort((a, b) => off(a.amount) - off(b.amount));
    /* Un seul ordre, ou plusieurs qui font le compte ensemble */
    const taken = near[0] && off(near[0].amount) <= SAME_AMOUNT ? [near[0]] : near.length && off(sum(near.map((l) => l.amount))) <= SAME_AMOUNT ? near : [];
    for (const l of taken) left.splice(left.indexOf(l), 1);
    return taken.length > 0;
  });
}

/** Ce qu'un fichier a changé. `replaced` : les notes à la main qui disaient la même chose. */
export interface Filed {
  facts: Facts;
  movements: Movement[];
  replaced: Movement[];
  known: number;
}

/** Range les placements choisis. Une opération déjà connue n'est jamais comptée deux fois. */
export function addPlacements(facts: Facts, source: string, chosen: { placement: Placement; found: Found }[], today: string, newId: () => string): Filed {
  const seen = new Set(facts.movements.map((m) => m.externalId).filter(Boolean));
  const assets = [...facts.assets];
  const movements: Movement[] = [];
  const replaced: Movement[] = [];
  let known = 0;
  for (const { placement, found } of chosen) {
    const twins = source === "bitpanda" ? twinsOf(facts, source, found.instrument) : [];
    const fresh = placement.lines.filter((l) => {
      const id = `${source}:${l.id}`;
      const twin = twins.findIndex((m) => m.type === l.type && Math.abs(m.quantity - l.quantity) <= l.quantity * 1e-6 && Math.abs(daysBetween(m.date, l.date)) <= 1);
      if (twin >= 0) twins.splice(twin, 1);
      if (seen.has(id) || twin >= 0) {
        known++;
        return false;
      }
      seen.add(id);
      return true;
    });
    if (!fresh.length) continue;
    let asset = sameAsset(assets, found.instrument);
    if (!asset) assets.push((asset = { id: newId(), name: found.name.slice(0, 60), pillar: placement.crypto ? "crypto" : pillarOfListed(found.kind, found.name), kind: found.kind, pricing: "market", instrument: found.instrument, createdAt: today }));
    const { id } = asset;
    replaced.push(...handTwins(facts.movements.filter((m) => m.assetId === id), fresh));
    for (const l of fresh) movements.push({ id: newId(), assetId: asset.id, type: l.type, date: l.date, quantity: l.quantity, amount: cents(l.amount), fees: cents(l.fees), externalId: `${source}:${l.id}` });
  }
  return { facts: { ...facts, assets, movements: [...facts.movements.filter((m) => !replaced.includes(m)), ...movements] }, movements, replaced, known };
}

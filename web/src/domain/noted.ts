import type { IsoDate } from "@shared/api";
import { addDays, monthsBefore } from "./dates";
import type { Asset, AssetKind, Estimate, Facts, Movement } from "./types";
import type { Ledger } from "./valuation";

/** Ce qui est noté à la main : une valeur suffit, le prix et la date d'achat viennent quand on les connaît. */

export const GOLD = "metal:XAU";

/** Aucune opération ne vient d'un fichier : tout se modifie. */
export const isNoted = (ledger: Ledger, assetId: string): boolean => !ledger.movementsOf(assetId).some((m) => m.externalId);

/** Un seul achat : son prix et sa date se corrigent d'un coup. */
export function onlyBuy(ledger: Ledger, assetId: string): Movement | null {
  const trades = ledger.movementsOf(assetId).filter((m) => m.type !== "income");
  return trades.length === 1 && trades[0]!.type === "buy" ? trades[0]! : null;
}

/** Une date d'achat inconnue se pose avant toutes les périodes : 1 jour, 1 mois et 1 an n'y gagnent rien d'inventé. */
function longAgo(ledger: Ledger): IsoDate {
  const year = addDays(monthsBefore(ledger.today, 12), -1);
  return ledger.firstDate && ledger.firstDate < year ? ledger.firstDate : year;
}

export interface Note {
  /** Actif coté : le nombre de parts, ou de grammes. Sinon 0 */
  quantity: number;
  /** Ce que ça vaut aujourd'hui, en euros */
  value: number;
  paid: number | null;
  date: IsoDate | null;
}

type NewId = () => string;

/** L'achat et les valeurs qui racontent cette note. `old` : l'achat déjà enregistré, à corriger. */
function write(facts: Facts, asset: Asset, note: Note, ledger: Ledger, newId: NewId, old?: Movement): Facts {
  const { today } = ledger;
  const manual = asset.pricing === "manual";
  const date = note.date ?? (asset.dateUnknown && old ? old.date : longAgo(ledger));
  const { costUnknown: _cost, dateUnknown: _date, ...plain } = asset;
  const saved: Asset = { ...plain, ...(note.paid === null ? { costUnknown: true } : {}), ...(note.date === null ? { dateUnknown: true } : {}) };
  let estimates = facts.estimates;
  let first = note.value;
  if (manual) {
    const kept = estimates.filter((e) => e.assetId === asset.id && e.date > date && e.date < today && (!old || e.date > old.date));
    first = kept.reduce<Estimate | null>((a, e) => (!a || e.date < a.date ? e : a), null)?.value ?? note.value;
    const at = (day: IsoDate, value: number): Estimate => ({ id: newId(), assetId: asset.id, date: day, value });
    /* Sans date d'achat, la première valeur connue vaut depuis le début : la courbe reste plate jusque-là */
    estimates = [...estimates.filter((e) => e.assetId !== asset.id), ...(note.date === null ? [at(date, first)] : []), ...kept, at(today, note.value)];
  }
  const buy: Movement = { id: old?.id ?? newId(), assetId: asset.id, type: "buy", date, quantity: manual ? 0 : note.quantity, amount: note.paid ?? first, fees: old?.fees ?? 0 };
  return {
    ...facts,
    assets: facts.assets.some((a) => a.id === asset.id) ? facts.assets.map((a) => (a.id === asset.id ? saved : a)) : [...facts.assets, saved],
    movements: [...facts.movements.filter((m) => m.id !== buy.id), buy],
    estimates,
  };
}

export const noteAsset = (facts: Facts, asset: Asset, note: Note, ledger: Ledger, newId: NewId): Facts => write(facts, asset, note, ledger, newId);

/** Corrige une note. Avec plusieurs opérations, seule la valeur d'aujourd'hui change : les opérations se corrigent une par une. */
export function editNoted(facts: Facts, asset: Asset, note: Note, ledger: Ledger, newId: NewId): Facts {
  const old = onlyBuy(ledger, asset.id);
  if (old || !ledger.movementsOf(asset.id).some((m) => m.type !== "income")) return write(facts, asset, note, ledger, newId, old ?? undefined);
  if (asset.pricing === "market") return facts;
  const estimates = facts.estimates.filter((e) => e.assetId !== asset.id || e.date !== ledger.today);
  return { ...facts, estimates: [...estimates, { id: newId(), assetId: asset.id, date: ledger.today, value: note.value }] };
}

export const removeAsset = (facts: Facts, assetId: string): Facts => ({
  ...facts,
  assets: facts.assets.filter((a) => a.id !== assetId),
  movements: facts.movements.filter((m) => m.assetId !== assetId),
  estimates: facts.estimates.filter((e) => e.assetId !== assetId),
});

const plain = (name: string): string => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** « Or », « Or physique », « Pièces d'or »… mais pas « Ordinateur » ni « Oracle ». */
export const isGold = (name: string): boolean => /(^|[\s'’])or($|[\s,])/.test(plain(name));

/** La nature d'un bien noté à la main, devinée à son nom. */
export function kindOf(pillar: Asset["pillar"], name: string): AssetKind {
  const text = plain(name);
  if (pillar === "crypto") return "crypto";
  if (pillar === "stocks") return /etf|world|s&p|nasdaq|msci|cac|stoxx/.test(text) ? "fund" : "stock";
  if (pillar === "realEstate") return /scpi/.test(text) ? "scpi" : /studio|loue|locati|parking|garage/.test(text) ? "rental" : "home";
  if (isGold(name)) return "gold";
  return /livret|ldds|lep\b|pel\b|cel\b|assurance|epargne/.test(text) ? "savings" : "other";
}

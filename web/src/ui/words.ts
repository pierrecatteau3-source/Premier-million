import type { Asset, AssetKind, Movement, PerPillar, Pillar } from "@/domain/types";
import { PILLAR_NAMES, PILLARS } from "@/domain/types";
import { PAID, type AssetState, type PriceInfo } from "@/domain/valuation";
import { GOLD } from "@/domain/noted";
import { fromIso, longDate } from "@/domain/dates";
import { eur, num, price, quantity } from "@/domain/format";
import { DRAPEAUX, MONDES, mondeDe } from "@/engine/mondes-liste";
import type { MonthPlan } from "@/domain/quests";

export const pillarOf = (a: Asset): number => PILLARS.indexOf(a.pillar);
export const pillarName = (i: number): string => PILLAR_NAMES[i]!;

export const KINDS: { value: AssetKind; name: string; pillar: Pillar }[] = [
  { value: "fund", name: "Fonds ou ETF", pillar: "stocks" },
  { value: "stock", name: "Action", pillar: "stocks" },
  { value: "crypto", name: "Crypto", pillar: "crypto" },
  { value: "home", name: "Résidence principale", pillar: "realEstate" },
  { value: "rental", name: "Bien loué", pillar: "realEstate" },
  { value: "scpi", name: "SCPI", pillar: "realEstate" },
  { value: "gold", name: "Or", pillar: "other" },
  { value: "savings", name: "Épargne placée", pillar: "other" },
  { value: "other", name: "Autre", pillar: "other" },
];

/** « en actions », « dans l'immobilier »… dans une phrase. */
export const inPillar = ["en actions", "en crypto", "dans l'immobilier", "en stable"];

export const GOALS = [500_000, 1_000_000, 2_000_000];
export const goalName = (goal: number): string => (goal === 500_000 ? "500 000 €" : goal === 1e6 ? "1 million" : goal === 2e6 ? "2 millions" : eur(goal));
/** « Ton million », « Tes 500 000 € » */
export const myGoal = (goal: number): string => (goal === 1e6 ? "Ton million" : `Tes ${goalName(goal)}`);

/** « Mer, niveau 2 », pour un nombre de drapeaux plantés. */
export function worldName(flags: number): string {
  const { id, niveau } = mondeDe(flags);
  return flags >= DRAPEAUX ? MONDES[id].nom : `${MONDES[id].nom}, niveau ${niveau + 1}`;
}
/** « 1er », « 2e »… */
export const nth = (n: number): string => (n === 1 ? "1er" : `${n}e`);

/** « 6 % », « 5,8 % » : un rendement par an. */
export const rateText = (rate: number): string => `${num(rate * 100, Math.round(rate * 1000) % 10 ? 1 : 0)}\u00a0%`;

/** L'année où l'on arrive. */
export const yearIn = (months: number, today: string): number => Number(today.slice(0, 4)) + Math.floor((Number(today.slice(5, 7)) - 1 + months) / 12);
/** « En 2049, à 50 ans », « Dans 8 mois ». null : pas en 50 ans. */
export function whenIs(months: number | null, today: string, birthYear = 0): string {
  if (months === null) return "Dans plus de 50 ans";
  if (months < 1) return "C'est fait";
  if (months < 24) return `Dans ${Math.round(months)} mois`;
  const year = yearIn(months, today);
  return `En ${year}${birthYear ? `, à ${year - birthYear} ans` : ""}`;
}

export const duration = (months: number): string => (months < 1 ? "moins d'un mois" : months < 24 ? `${Math.round(months)} mois` : `${Math.floor(months / 12)} ans`);

const hour = (d: Date): string => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(":", " h ");

/** Le cours d'une part, ou d'un gramme d'or. null : seul le prix payé est connu, ou c'est un bien sans cours. */
export const priceNow = ({ asset, price: p }: Pick<AssetState, "asset" | "price">): string | null => (p && p.source !== PAID ? `${price(p.value)}${asset.instrument === GOLD ? " le g" : ""}` : null);

/** De quand date ce cours, et d'où il vient. */
export function priceLine(p: PriceInfo | null, today: string): string {
  if (!p) return "Pas encore de cours.";
  if (p.source === PAID) return `Cours introuvable pour l'instant. Compté au prix payé, ${price(p.value)} la part.`;
  const day = p.date === today ? "d'aujourd'hui" : `du ${longDate(p.date)}`;
  const time = p.at ? hour(new Date(p.at)) : "";
  return `Prix ${day}${time ? ` à ${time}` : ", à la clôture"} (${p.source}).`;
}

/** « ce mois-ci : 300 € en crypto et 120 € dans l'immobilier » */
export function planSentence(plan: Pick<MonthPlan, "monthly">): string {
  const parts = [0, 1, 2, 3].filter((i) => plan.monthly[i]! > 0).sort((a, b) => plan.monthly[b]! - plan.monthly[a]!).map((i) => `${eur(plan.monthly[i]!)} ${inPillar[i]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} et ${parts.at(-1)}` : (parts[0] ?? "");
}

export const heaviest = (share: PerPillar): number => share.indexOf(Math.max(...share));
/** « Amundi Index Solutions - Amundi MSCI World Swap UCITS ETF EUR Acc » devient « Amundi MSCI World Swap ». */
export function shortName(name: string): string {
  const fund = /\b(UCITS|ETF)\b/i.test(name);
  let short = (fund ? name.split(/ [-–] /).at(-1)! : name).replace(/\b(UCITS|ETF)\b/gi, " ").replace(/\s+/g, " ").trim();
  for (let last = ""; fund && last !== short; ) {
    last = short;
    short = short.replace(/[ (\-,]+(EUR|USD|GBP|CHF|Acc|Dist|Inc|Accumulating|Distributing|Capitalisation|Hedged|[CDA]|1[CD])\)?$/i, "");
  }
  return (short.length >= 3 ? short : name).slice(0, 60);
}
const LEGAL = /[ ,]+(SE|S\.?A\.?|SCA|Inc\.?|Corp\.?|Corporation|Incorporated|Company|Co\.?|PLC|N\.?V\.?|AG|Ltd\.?|Limited|Holdings?|Group|Class [A-C]|Société [A-Za-zé]+)$/i;
/** Le nom qui tient sur une ligne : « LVMH Moët Hennessy - Louis Vuitton, Société Européenne » devient « LVMH Moët Hennessy ». */
export function nick(name: string): string {
  let short = shortName(name).replace(/ \([^)]*\)$/, "").split(/ [-–] /)[0]!.trim();
  for (let last = ""; last !== short; ) {
    last = short;
    short = short.replace(LEGAL, "");
  }
  if (short.length < 2) short = name;
  if (short.length <= 28) return short;
  const cut = short.slice(0, 28);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 16)).trim()}…`;
}
/** Une quantité qu'on lit d'un coup d'œil : « 0,01235 », « 12,35 ». */
export const roughly = (n: number): string => quantity(Number(n.toPrecision(4)));
/** « mer. 30 déc., 14 h 45 » */
export const dayAndHour = (at: number): string => {
  const d = new Date(at);
  return `${d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}, ${hour(d)}`;
};
/** « sam. 9 janv. » */
export const dayName = (iso: string): string => fromIso(iso).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
export const shortDate = (iso: string): string => fromIso(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
export const verb = (m: Movement, a: Asset): string => (m.type === "income" ? "Revenu" : a.pricing === "manual" ? (m.type === "buy" ? "Versement" : "Retrait") : m.type === "buy" ? "Achat" : "Vente");

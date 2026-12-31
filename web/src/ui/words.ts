import { monthsTo } from "@/domain/analysis";
import type { Asset, AssetKind, Movement, PerPillar, Pillar, Profile } from "@/domain/types";
import { PILLARS } from "@/domain/types";
import type { PriceInfo } from "@/domain/valuation";
import { fromIso, longDate, monthName } from "@/domain/dates";
import { eur, price, quantity } from "@/domain/format";
import type { MonthPlan } from "@/domain/quests";
import { PILIERS } from "@/engine/catalogue";

export const pillarOf = (a: Asset): number => PILLARS.indexOf(a.pillar);
export const pillarName = (i: number): string => PILIERS[i]!.nom;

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

/** « l'immobilier », « les actions »… dans une phrase. */
export const inPillar = ["en actions", "en crypto", "dans l'immobilier", "dans Autre"];
export const onPillar = ["les actions", "la crypto", "l'immobilier", "le pilier Autre"];
export const QUEST_TITLES = ["Renforce les actions", "Renforce la crypto", "Complète l'immobilier", "Garnis le pilier Autre"];
export const FOUND_TITLES = ["Fonde le pilier Actions", "Fonde le pilier Crypto", "Fonde le pilier Immobilier", "Fonde le pilier Autre"];

export const GOALS = [500_000, 1_000_000, 2_000_000];
export const goalName = (goal: number): string => (goal === 500_000 ? "500 000 €" : goal === 1e6 ? "1 million" : goal === 2e6 ? "2 millions" : eur(goal));
export const goalTitle = (goal: number): string => (goal === 1e6 ? "Le million" : goal === 2e6 ? "Les 2 millions" : `Les ${goalName(goal)}`);

export const duration = (months: number): string => (months < 1 ? "moins d'un mois" : months < 24 ? `${Math.round(months)} mois` : `${Math.floor(months / 12)} ans`);
/** « Dans 7 mois », puis « À 42 ans » quand on connaît ton âge. */
export function whenReached(months: number | null, birthYear: number, today: string): string {
  if (months === null) return "Pas à ce rythme";
  if (months < 24) return `Dans ${Math.max(1, months)} mois`;
  const year = Number(today.slice(0, 4)) + Math.floor((Number(today.slice(5, 7)) - 1 + months) / 12);
  return birthYear ? `À ${year - birthYear} ans` : `En ${year}`;
}

/** Quand une étape est atteinte. Sans épargne notée, pas de date inventée : seulement ce qu'il reste. */
export function arrival(target: number, wealth: number, profile: Profile, today: string): string {
  if (wealth >= target) return "Atteint";
  if (profile.monthlySaving <= 0) return `Encore ${eur(target - wealth)}`;
  return whenReached(monthsTo(target, wealth, profile), profile.birthYear, today);
}

const hour = (d: Date): string => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(":", " h ");

export function priceLine(p: PriceInfo | null, today: string): string {
  if (!p) return "Pas encore de cours.";
  if (p.source === "Prix payé") return `Cours introuvable pour l'instant. Compté au prix payé, ${price(p.value)} la part.`;
  const day = p.date === today ? "aujourd'hui" : `le ${longDate(p.date)}`;
  const time = p.at ? hour(new Date(p.at)) : "";
  return `Une part vaut ${price(p.value)}, ${day}${time ? ` à ${time}` : " à la clôture"} (${p.source}).`;
}

/** « ce mois-ci : 300 € en crypto et 120 € dans l'immobilier » */
export function planSentence(plan: Pick<MonthPlan, "monthly">): string {
  const parts = [0, 1, 2, 3].filter((i) => plan.monthly[i]! > 0).sort((a, b) => plan.monthly[b]! - plan.monthly[a]!).map((i) => `${eur(plan.monthly[i]!)} ${inPillar[i]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} et ${parts.at(-1)}` : (parts[0] ?? "");
}

export const heaviest = (share: PerPillar): number => share.indexOf(Math.max(...share));
export const thisMonth = (today: string): string => monthName(today);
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
export const shortDate = (iso: string): string => fromIso(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
export const verb = (m: Movement, a: Asset): string => (m.type === "income" ? "Revenu" : a.pricing === "manual" ? (m.type === "buy" ? "Versement" : "Retrait") : m.type === "buy" ? "Achat" : "Vente");

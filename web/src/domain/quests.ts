import { balance, sum, TOLERANCE, weights, type Balance } from "./analysis";
import { asideGoal, chapterOf } from "./chapters";
import { addDays, addMonths, dayAndMonth, endOfMonth, mondayOf, monthOf, weekday } from "./dates";
import { eur, proportion } from "./format";
import { PILLARS, type Asset, type Facts, type PerPillar } from "./types";
import type { Ledger } from "./valuation";

export interface MonthPlan extends Balance {
  /** Tu as choisi ta répartition. Sinon, rien n'est à renforcer : l'appli ne vise rien à ta place */
  chosen: boolean;
  /** Quête finie : la part d'épargne prévue pour ce pilier a été versée ce mois-ci */
  done: [boolean, boolean, boolean, boolean];
  /** Les piliers à renforcer, du plus en retard au moins en retard */
  quests: number[];
}

const NO_PLAN: Omit<MonthPlan, "chosen"> = { missing: [0, 0, 0, 0], total: 0, monthly: [0, 0, 0, 0], balanced: false, done: [false, false, false, false], quests: [] };

/** Ce qui manque se compte aujourd'hui. Les montants du mois, eux, partent du 1er : ils ne bougent pas pendant que tu verses. */
export function monthPlan(facts: Pick<Facts, "profile">, ledger: Ledger, month = monthOf(ledger.today)): MonthPlan {
  const { targets, targetsChosen, monthlySaving } = facts.profile;
  if (!targetsChosen) return { ...NO_PLAN, chosen: false };
  const eve = addDays(`${month}-01`, -1);
  const start = [0, 0, 0, 0] as PerPillar;
  for (const a of ledger.assets) start[PILLARS.indexOf(a.pillar)]! += ledger.valueAt(a, eve);
  const now = ledger.pillars();
  const from = sum(start) > 0 ? start : now;
  const plan = balance(from, targets, monthlySaving);
  const quests = sum(from) > 0 ? [0, 1, 2, 3].filter((i) => plan.missing[i]! > 0 && plan.monthly[i]! > 0).sort((a, b) => plan.monthly[b]! - plan.monthly[a]!) : [];
  const done = PILLARS.map((_, i) => quests.includes(i) && ledger.netInPillar(i, month) >= plan.monthly[i]! * 0.95) as MonthPlan["done"];
  return { ...balance(now, targets, monthlySaving), monthly: plan.monthly, chosen: true, done, quests };
}

export const questId = (month: string, pillar: number): string => `${month}:${PILLARS[pillar]}`;

/** Une quête : une seule chose utile à faire, et pourquoi. `do` : ce que son bouton ouvre. */
export interface Quest {
  id: string;
  text: string;
  why: string;
  done: boolean;
  do: "note" | "add" | "sell" | "infos" | "chapter";
}
export interface Quests {
  week: Quest[];
  month: Quest[];
}

type Known = Pick<Facts, "profile" | "decisions" | "progress">;
const IN_PILLAR = ["les actions", "la crypto", "l'immobilier", "le stable"];
/** Une phrase par chapitre : la même quête n'a pas la même raison au début et à la fin. */
const told = ({ progress }: Pick<Facts, "progress">, ...words: [first: string, second: string, third: string]): string => words[chapterOf(progress.flags).n - 1]!;

/** Tu as vendu cette semaine : la raison se note tant qu'elle est fraîche. */
function why(known: Known, ledger: Ledger): Quest | null {
  const monday = mondayOf(ledger.today);
  const sales = ledger.movements.filter((m) => m.type === "sell" && m.date >= monday && m.date <= ledger.today);
  const last = sales.at(-1);
  if (!last) return null;
  const sold = new Set(sales.map((m) => m.assetId));
  const what = sold.size > 1 ? `${sold.size} placements` : ledger.assets.find((a) => a.id === last.assetId)!.name;
  return {
    id: `${monday}:pourquoi`,
    text: `Tu as vendu ${what} ${last.date === ledger.today ? "aujourd'hui" : weekday(last.date)}, note pourquoi`,
    why: told(known, "Une phrase suffit. C'est comme ça qu'on apprend", "Une phrase suffit : est-ce que ça sert ta répartition ?", "Une phrase suffit : c'était prévu, ou c'était la peur ?"),
    done: known.decisions.some((d) => d.date >= last.date),
    do: "note",
  };
}

/** La part d'une action ou d'une crypto à elle seule au-delà de laquelle elle pèse trop lourd. */
function limitOf(asset: Asset, { profile: { targets, targetsChosen }, progress }: Known): number {
  const { alone } = chapterOf(progress.flags);
  const target = targetsChosen ? targets[PILLARS.indexOf(asset.pillar)]! : alone;
  return (asset.kind === "crypto" ? target : Math.min(alone, target)) / 100;
}

/** L'action ou la crypto qui dépasse le plus sa limite ce jour-là. Un fonds contient déjà beaucoup d'entreprises. */
export function heaviest(known: Known, ledger: Ledger, date: string, only?: Asset): { asset: Asset; share: number; limit: number } | null {
  const total = ledger.totalAt(date);
  if (total <= 0) return null;
  const over = (only ? [only] : ledger.assets.filter((a) => a.kind === "stock" || a.kind === "crypto"))
    .map((asset) => ({ asset, share: ledger.valueAt(asset, date) / total, limit: limitOf(asset, known) }))
    .filter((x) => x.share > x.limit + TOLERANCE / 100)
    .sort((a, b) => b.share - b.limit - (a.share - a.limit));
  return over[0] ?? null;
}

const lightenId = (month: string): string => `${month}:alleger`;

function lighten(known: Known, ledger: Ledger): Quest | null {
  const start = heaviest(known, ledger, addDays(`${monthOf(ledger.today)}-01`, -1));
  const now = heaviest(known, ledger, ledger.today, start?.asset);
  const found = now ?? start;
  if (!found) return null;
  const { asset, share, limit } = found;
  const aim = asset.kind === "crypto" && known.profile.targetsChosen ? "pour une cible crypto de" : "mieux vaut rester sous";
  const weight = `${proportion(share)} de tes placements à lui seul, ${aim} ${proportion(limit)}`;
  return {
    id: lightenId(monthOf(ledger.today)),
    text: told(known, `${asset.name} pèse trop lourd, n'en rachète pas ce mois-ci`, `${asset.name} pèse trop lourd, allège-le ou n'en rachète pas`, `Allège ${asset.name}, ou au moins n'en rachète pas`),
    why: told(known, `${weight}. Verse ailleurs, et sa part baisse toute seule`, weight, `${weight}. S'il perd la moitié, tu perds ${eur(ledger.valueAt(asset, ledger.today) / 2)}`),
    done: !now,
    do: "sell",
  };
}

/** Le mois d'avant, un placement trop lourd n'a pas été racheté : c'était l'autre façon de finir la quête. */
function restrained(known: Known, ledger: Ledger): string | null {
  const month = addMonths(monthOf(ledger.today), -1);
  if (known.profile.createdAt > `${month}-01`) return null;
  const start = heaviest(known, ledger, addDays(`${month}-01`, -1));
  return start && !ledger.movementsOf(start.asset.id).some((m) => m.type === "buy" && m.date >= `${month}-01` && m.date <= endOfMonth(month)) ? lightenId(month) : null;
}

/** Le pilier qui compte double à chaque chapitre : le fonds large au début, le stable à la fin. Au deuxième, aucun. */
const FIRST = [0, -1, 3];
const CRYPTO = 1;

function reinforce(known: Known, ledger: Ledger, plan: MonthPlan, month = monthOf(ledger.today)): Quest | null {
  const { profile, progress } = known;
  const { n } = chapterOf(progress.flags);
  const need = profile.monthlySaving > 0 ? plan.monthly : plan.missing;
  const weigh = (i: number): number => need[i]! * (i === FIRST[n - 1] ? 2 : i === CRYPTO && n !== 2 ? 0.5 : 1);
  const late = [...(profile.monthlySaving > 0 ? plan.quests : plan.chosen ? [0, 1, 2, 3].filter((i) => plan.missing[i]! > 0) : [])].sort((a, b) => weigh(b) - weigh(a));
  const pillar = late.find((i) => questId(month, i) in progress.quests) ?? late[0];
  if (pillar === undefined || !ledger.holdings().length) return null;
  const monthly = plan.monthly[pillar]!;
  return {
    id: questId(month, pillar),
    text: told(known, `Fais ton versement du mois dans ${IN_PILLAR[pillar]}`, `Renforce ${IN_PILLAR[pillar]}, ton pilier le plus en retard`, pillar === 3 ? "Ajoute du stable : fonds en euros, obligations ou or" : `Complète ${IN_PILLAR[pillar]}, sans toucher au reste`),
    why: `${proportion(weights(ledger.pillars())[pillar]!)} aujourd'hui, pour une cible de ${profile.targets[pillar]}\u00a0%${monthly > 0 ? `. Ta part du mois : ${eur(monthly)}` : ""}`,
    done: monthly > 0 ? plan.done[pillar]! : ledger.netInPillar(pillar, month) > 0,
    do: "add",
  };
}

/** Au premier chapitre, sans répartition choisie : verser compte plus que choisir. */
function save({ profile }: Known, ledger: Ledger, month = monthOf(ledger.today)): Quest | null {
  const { monthlySaving, targetsChosen } = profile;
  if (targetsChosen || monthlySaving <= 0 || !ledger.holdings().length) return null;
  const paid = sum(PILLARS.map((_, i) => ledger.netInPillar(i, month)));
  return { id: `${month}:verser`, text: "Verse ce que tu avais prévu ce mois-ci", why: `${eur(monthlySaving)}. À ce stade, c'est ce qui compte le plus`, done: paid >= monthlySaving * 0.95, do: "add" };
}

/** Le fichier du courtier arrive souvent le mois d'après : un versement fait à temps compte quand même, jusqu'à trois mois en arrière. */
const LATE = 3;
function paidLate(known: Known, ledger: Ledger): string[] {
  return Array.from({ length: LATE }, (_, i) => addMonths(monthOf(ledger.today), -1 - i)).flatMap((month) => {
    if (known.profile.createdAt > `${month}-01`) return [];
    const quest = reinforce(known, ledger, monthPlan(known, ledger, month), month) ?? save(known, ledger, month);
    return quest?.done ? [quest.id] : [];
  });
}

/** L'argent de côté n'a pas d'historique : une fois finie, la quête se relit dans ce qui est noté. */
function cushion(known: Known, ledger: Ledger): Quest | null {
  const start = `${monthOf(ledger.today)}:coussin`;
  const kept = Object.keys(known.progress.quests).filter((id) => id.startsWith(start)).sort().at(-1);
  const months = kept ? Number(kept.slice(start.length)) : asideGoal(known);
  if (!months) return null;
  const { monthlyExpenses, emergencyFund } = known.profile;
  const reason = months === 1 ? "C'est la première chose à faire, avant de placer plus" : told(known, "Une panne ou un imprévu ne touchera pas à tes placements", "C'est ta base, garde-la pleine pendant que tu répartis", "Avec cette somme, tu ne veux jamais vendre en pleine baisse");
  return { id: `${start}${months}`, text: `Mets de côté ${months === 1 ? "un" : months} mois de dépenses`, why: `Il manque ${eur(months * monthlyExpenses - emergencyFund)}. ${reason}`, done: !!kept, do: "infos" };
}

/** Le geste « je garde ma répartition », noté une fois par chapitre. */
export const keepMark = (chapter: number): string => `cibles:${chapter}`;

/** Une fois par chapitre, à partir du deuxième : la répartition se choisit, ou se relit. */
function review({ profile, progress }: Known, ledger: Ledger): Quest | null {
  const { n } = chapterOf(progress.flags);
  if (n < 2 || !ledger.holdings().length) return null;
  const month = monthOf(ledger.today);
  const end = `:repartition${n}`;
  const kept = Object.keys(progress.quests).find((id) => id.endsWith(end));
  if (kept && !kept.startsWith(month)) return null;
  return {
    id: kept ?? month + end,
    text: profile.targetsChosen ? "Relis ta répartition, tu as changé de chapitre" : "Choisis la répartition que tu vises",
    why: n === 2 ? "L'immobilier entre en jeu, et un peu de crypto" : "Moins de paris, plus de stable",
    done: !!kept || keepMark(n) in progress.marks,
    do: "chapter",
  };
}

/** Ce qui compte d'abord, à chaque chapitre. */
function wanted(known: Known, ledger: Ledger, plan: MonthPlan): (Quest | null)[] {
  const { n } = chapterOf(known.progress.flags);
  const aside = cushion(known, ledger);
  const more = reinforce(known, ledger, plan);
  const less = lighten(known, ledger);
  if (n === 1) return [aside, asideGoal(known) === 1 ? null : (more ?? save(known, ledger)), less];
  return n === 2 ? [review(known, ledger), less, more, aside] : [review(known, ledger), less, aside, more];
}

/** Ce qui aide vraiment à structurer le portefeuille : une quête par semaine et deux par mois au plus, aucune pour meubler. */
export function questsOf(facts: Known, ledger: Ledger, plan: MonthPlan): Quests {
  const { quests } = facts.progress;
  const keep = (list: (Quest | null)[], most: number): Quest[] => list.filter((q) => q !== null).slice(0, most).map((q) => ({ ...q, done: q.done || q.id in quests }));
  return { week: keep([why(facts, ledger)], 1), month: keep(wanted(facts, ledger, plan), 2) };
}

/** Ce qui vient de changer dans les infos : l'argent de côté a passé son but, ou la répartition a été choisie. */
function crossed(facts: Known, ledger: Ledger, before: Known): string[] {
  const { profile } = facts;
  const was = before.profile;
  const months = asideGoal(before);
  const aside = months > 0 && profile.emergencyFund > was.emergencyFund && profile.emergencyFund >= months * profile.monthlyExpenses;
  const again = review(facts, ledger);
  const chosen = profile.targetsChosen && (!was.targetsChosen || profile.targets.some((t, i) => t !== was.targets[i]));
  return [...(aside ? [`${monthOf(ledger.today)}:coussin${months}`] : []), ...(again && chosen ? [again.id] : [])];
}

/** Les quêtes finies qui ne sont pas encore notées. Sans les cours, le poids de chacun serait faux : on attend. */
export function finished(facts: Known, ledger: Ledger, { week, month }: Quests, priced: boolean, before: Known = facts): string[] {
  const last = priced ? restrained(facts, ledger) : null;
  const done = [...week, ...(priced ? month : [])].filter((q) => q.done).map((q) => q.id);
  return [...new Set([...done, ...crossed(facts, ledger, before), ...(last ? [last] : []), ...(priced ? paidLate(facts, ledger) : [])])].filter((id) => !(id in facts.progress.quests));
}

/** Un pari à proposer à un ami : tenir sa propre quête. Il ne dit aucun montant. */
export interface Dare {
  text: string;
  pitch: string;
  until: string;
}
/** Le versement du mois d'abord, puis les quêtes du mois. null : il n'y a rien à tenir, ou plus le temps. */
export function dareOf({ profile, movements }: Pick<Facts, "profile" | "movements">, { month }: Quests, today: string): Dare | null {
  const now = monthOf(today);
  const end = endOfMonth(now);
  if (today >= end) return null;
  if (profile.monthlySaving > 0 && !movements.some((m) => m.type === "buy" && monthOf(m.date) === now)) {
    const usual = `${now}-${String(profile.savingDay).padStart(2, "0")}`;
    const until = profile.savingDay && usual > today && usual < end ? usual : end;
    return { text: `Je fais mon versement du mois avant le ${dayAndMonth(until)}`, pitch: `Parie une pizza que tu verses avant le ${dayAndMonth(until)}`, until };
  }
  return month.some((q) => !q.done) ? { text: `Je finis mes quêtes du mois avant le ${dayAndMonth(end)}`, pitch: `Parie une pizza que tu finis tes quêtes avant le ${dayAndMonth(end)}`, until: end } : null;
}

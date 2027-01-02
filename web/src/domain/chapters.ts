import { FLAGS } from "./flags";
import type { Facts, PerPillar } from "./types";

/** Un chapitre : un tour des cinq mondes, et ce qui change quand la somme à gérer grandit. */
export interface Chapter {
  n: number;
  name: string;
  /** Ce que devient le personnage */
  hero: string;
  idea: string;
  invest: string;
  risk: string;
  quests: string;
  /** Ce qu'il en reste, à la fin de l'histoire */
  learned: string;
  /** Ce que raconte son film : d'où il vient, l'idée, la stratégie */
  story: [past: string, idea: string, plan: string];
  /** Les trois règles à retenir, en gros */
  rules: [number: string, text: string][];
  /** Un repère de répartition, en pour cent : actions, crypto, immobilier, autre */
  mix: PerPillar;
  /** La part d'une action à elle seule à ne pas dépasser, en pour cent */
  alone: number;
  /** L'argent de côté qu'il faut, en mois de dépenses */
  aside: number;
  /** La note de risque à partir de laquelle il devient moyen, puis élevé : on en supporte de moins en moins */
  levels: [medium: number, high: number];
  /** Les succès qui vont avec, puis celui qui tombe au bout */
  wins: string[];
  last: string;
}

/** Cinq drapeaux par chapitre : un par monde. */
const LAP = 5;

export const CHAPTERS: Chapter[] = [
  {
    n: 1,
    name: "Poser les bases",
    hero: "l'apprenti",
    idea: "Ici, ce que tu verses compte bien plus que ce que tu choisis.",
    invest: "D'abord de l'argent de côté, puis un fonds large qui contient des centaines d'entreprises. C'est assez pour démarrer.",
    risk: "Une baisse se rattrape en quelques versements. C'est le bon moment pour apprendre.",
    quests: "Un mois de dépenses de côté, puis trois. Et verser chaque mois ce que tu as prévu.",
    learned: "Tu as mis de l'argent de côté, puis tu as versé chaque mois. Tout est parti de là.",
    story: ["Quinze drapeaux à planter jusqu'au million, et trois chapitres pour y arriver. Voici le premier.", "Au début, ce que tu verses compte bien plus que ce que tu choisis.", "La stratégie tient en deux étapes : un peu d'argent de côté, puis un fonds large."],
    rules: [["1 fois", "par mois, tu verses ce que tu as prévu"], ["3 mois", "de dépenses de côté, pour les imprévus"], ["30\u00a0%", "au plus dans une seule action"]],
    mix: [80, 5, 0, 15],
    alone: 30,
    aside: 3,
    levels: [40, 65],
    wins: ["cochon", "euro", "calendrier", "parapluie"],
    last: "marches",
  },
  {
    n: 2,
    name: "Élargir",
    hero: "l'explorateur",
    idea: "Un seul pilier ne suffit plus. Tu commences à répartir.",
    invest: "L'immobilier entre en jeu, avec quelques actions et une petite part de crypto.",
    risk: "Si un pilier tombe, les autres tiennent. Une action seule reste sous 20 %.",
    quests: "Choisir ta répartition, renforcer le pilier en retard, alléger ce qui pèse trop.",
    learned: "Tu as réparti sur plusieurs piliers. Quand l'un tombait, les autres tenaient.",
    story: ["Cinq drapeaux plantés. La somme grandit, et la façon de jouer change avec elle.", "Si tout repose sur un seul pilier, une mauvaise année fait tout pencher. On en ajoute.", "Un peu moins d'actions, de l'immobilier, et une petite part de crypto."],
    rules: [["4 piliers", "portent ton total, plus un seul"], ["3 mois", "de dépenses de côté, toujours"], ["20\u00a0%", "au plus dans une seule action"]],
    mix: [55, 10, 25, 10],
    alone: 20,
    aside: 3,
    levels: [35, 60],
    wins: ["avion", "tabouret", "panier", "balance"],
    last: "mallette",
  },
  {
    n: 3,
    name: "Protéger",
    hero: "le capitaine",
    idea: "Une seule baisse peut coûter plus qu'une année d'épargne. Maintenant, on tient le cap.",
    invest: "Moins de paris et plus de stable : fonds en euros, obligations, or. Et des placements qui versent un revenu.",
    risk: "Une action seule reste sous 10 %, et tu gardes six mois de dépenses de côté.",
    quests: "Revoir ta répartition, alléger tes plus grosses lignes, compléter ton argent de côté.",
    learned: "Tu as réduit les paris et gardé ton sang-froid quand ça secouait.",
    story: ["Dix drapeaux plantés. Cette fois, la somme est devenue sérieuse.", "Maintenant, une seule baisse peut coûter plus qu'une année d'épargne. On jette l'ancre.", "Moins de paris, plus de stable, et des placements qui te versent un revenu."],
    rules: [["6 mois", "de dépenses de côté, pour ne jamais vendre dans l'urgence"], ["30\u00a0%", "de stable : fonds en euros, obligations, or"], ["10\u00a0%", "au plus dans une seule action"]],
    mix: [40, 5, 25, 30],
    alone: 10,
    aside: 6,
    levels: [30, 50],
    wins: ["vagues", "cle", "tortue", "ancre"],
    last: "trophee",
  },
];

/** Où en est l'histoire : 1, 2 ou 3, puis 4 pour l'épilogue, une fois le million atteint. */
export const stepOf = (flags: number): number => Math.min(CHAPTERS.length + 1, Math.floor(flags / LAP) + 1);
/** Le chapitre dont les repères s'appliquent. Après le million, on continue de protéger. */
export const chapterOf = (flags: number): Chapter => CHAPTERS[Math.min(CHAPTERS.length, stepOf(flags)) - 1]!;
/** Les sommes entre lesquelles il se joue. */
export const budgetOf = ({ n }: Chapter): [from: number, to: number] => [FLAGS[(n - 1) * LAP - 1] ?? 0, FLAGS[n * LAP - 1]!];
/** Le chapitre d'un succès mis en avant. */
export const chapterOfWin = (id: string): Chapter | undefined => CHAPTERS.find((c) => c.last === id || c.wins.includes(id));

/** Ce que coûte une baisse de 10 % sur les placements, et combien de mois d'épargne il faut pour la rattraper. */
export function dropOf(value: number, monthlySaving: number): { loss: number; months: number | null } {
  const loss = value / 10;
  return { loss, months: monthlySaving > 0 ? loss / monthlySaving : null };
}

/** Un an de versements : ce qu'il a mis, et ce que ça rapporte à 5 % par an. */
export function yearOf(monthly: number): [paid: number, gained: number] {
  const months = Array.from({ length: 12 }, (_, i) => monthly * (1.05 ** ((i + 1) / 12) - 1));
  return [monthly * 12, months.reduce((a, b) => a + b)];
}

/** Combien de mois de dépenses garder de côté : d'abord un seul, puis ce que demande le chapitre. 0 : c'est fait, ou les dépenses ne sont pas connues. */
export function asideGoal({ profile, progress }: Pick<Facts, "profile" | "progress">): number {
  const { monthlyExpenses, emergencyFund } = profile;
  if (monthlyExpenses <= 0) return 0;
  const goal = emergencyFund < monthlyExpenses ? 1 : chapterOf(progress.flags).aside;
  return emergencyFund < goal * monthlyExpenses ? goal : 0;
}

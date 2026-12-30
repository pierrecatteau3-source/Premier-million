import type { Context } from "./achievements";
import { eur, plural } from "./format";
import type { Facts } from "./types";

/** Quand chaque île sort de la brume. Une île ouverte le reste, même si le marché baisse. */
export const HOLDINGS_FOR_ANALYSIS = 3;
export const VALUE_FOR_ANALYSIS = 3_000;
export const WINS_FOR_THEATRE = 8;
export const WINS_FOR_VOLCANO = 15;

/** Patrimoine, Analyse, Théâtre, puis le volcan : toujours dans cet ordre, une à la fois */
export const GATED = [1, 2, 3, 5] as const;
export type Gated = (typeof GATED)[number];
export const isGated = (island: number): island is Gated => (GATED as readonly number[]).includes(island);

/** Retenus dans `progress.marks` : l'île a été présentée, puis visitée. */
export const openKey = (island: number): string => `ile:${island}`;
export const visitKey = (island: number): string => `vu:${island}`;

type Marks = Facts["progress"]["marks"];
/** « boussole » est la marque du volcan trouvé, d'avant la brume. */
export const isOpen = (marks: Marks, island: number): boolean => !isGated(island) || openKey(island) in marks || (island === 5 && "boussole" in marks);

const wins = (c: Context): number => Object.keys(c.facts.progress.unlocked).length;

export function isEarned(c: Context, island: Gated): boolean {
  if (!c.facts.movements.length) return false;
  if (island === 1) return true;
  if (island === 2) return c.holdings.length >= HOLDINGS_FOR_ANALYSIS || c.value >= VALUE_FOR_ANALYSIS;
  return wins(c) >= (island === 3 ? WINS_FOR_THEATRE : WINS_FOR_VOLCANO);
}

/** La prochaine île à présenter, s'il y en a une de gagnée. */
export const nextIsland = (c: Context): Gated | null => GATED.find((i) => !isOpen(c.facts.progress.marks, i) && isEarned(c, i)) ?? null;

/** Ce qu'il reste à faire pour ouvrir une île. Le volcan est une surprise : on n'en dit rien. */
export function unlockHint(c: Context, island: number): string {
  if (island !== 5 && isGated(island) && isEarned(c, island)) return "Elle arrive";
  if (island === 1) return "Ajoute un premier placement";
  if (island === 2) return `Encore ${plural(HOLDINGS_FOR_ANALYSIS - c.holdings.length, "placement")}, ou ${eur(Math.ceil(VALUE_FOR_ANALYSIS - c.value))}`;
  if (island === 3) return `Encore ${plural(Math.max(1, WINS_FOR_THEATRE - wins(c)), "succès", "succès")}`;
  return "";
}

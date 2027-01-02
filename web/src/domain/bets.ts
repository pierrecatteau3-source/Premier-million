import type { Bet, Debt, Player, Slate, Stake } from "@shared/bets";

/** Les défis et l'ardoise, vus par une personne. Le serveur tient les comptes, ici on les lit. */

export const plays = (b: Bet, me: string): boolean => b.from.id === me || b.to.id === me;
export const rivalOf = (b: Bet, me: string): Player => (b.from.id === me ? b.to : b.from);
export const nameIn = (b: Bet, id: string | null): string => (b.from.id === id ? b.from : b.to).pseudo;
export const loserOf = (b: Bet): Player => (b.winner === b.from.id ? b.to : b.from);
export const isLive = (b: Bet): boolean => b.state !== "won" && b.state !== "off";

/** Ce défi attend quelque chose de moi : une réponse, un résultat, mon vote, ou que je voie sa suite. */
export function awaits(b: Bet, me: string, today: string): boolean {
  if (!plays(b, me)) return b.state === "vote" && !b.myVote;
  return b.fresh || (b.state === "sent" && b.to.id === me) || (b.state === "claimed" && b.claimedBy !== me) || (b.state === "on" && b.endsOn <= today);
}
export const toConfirm = (d: Debt, me: string): boolean => d.state === "asked" && d.from.id === me;
/** Combien de choses m'attendent autour du feu et dans l'ardoise. */
export const waiting = (s: Slate, me: string, today: string): number => s.bets.filter((b) => awaits(b, me, today)).length + s.debts.filter((d) => toConfirm(d, me)).length;

/** Ceux qui m'attendent d'abord, puis les autres en cours, les plus proches de la fin en tête. Les finis ferment la marche. */
export function inOrder(bets: readonly Bet[], me: string, today: string): Bet[] {
  const rank = (b: Bet): number => (awaits(b, me, today) ? 0 : isLive(b) ? (plays(b, me) ? 1 : 2) : 3);
  return [...bets].sort((a, b) => rank(a) - rank(b) || (isLive(a) ? a.endsOn.localeCompare(b.endsOn) : b.createdAt - a.createdAt));
}

/** Ce qui change d'un coup d'œil mérite son film : un défi reçu, accepté, ou fini. */
export type Scene = "sent" | "on" | "won";
export const sceneOf = (b: Bet, me: string): Scene | null => (!plays(b, me) || b.state === "claimed" || b.state === "vote" || b.state === "off" ? null : b.state);

/** L'ardoise : d'un côté ce qu'on me doit, de l'autre ce que je dois. Rien ne se compense. */
export function sides(debts: readonly Debt[], me: string): { owed: Debt[]; owing: Debt[] } {
  return { owed: debts.filter((d) => d.to.id === me), owing: debts.filter((d) => d.from.id === me) };
}
/** Une dette pas encore confirmée ne compte pas. */
export const settledStakes = (debts: readonly Debt[]): Stake[] => debts.filter((d) => d.state === "open").map((d) => d.stake);

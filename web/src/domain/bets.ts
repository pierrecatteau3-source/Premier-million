import type { Group } from "@shared/api";
import { twice, type Belt, type Bet, type Debt, type Player, type Poll, type Slate, type Stake } from "@shared/bets";

/** Les défis, la ceinture et l'ardoise, vus par une personne. Le serveur tient les comptes, ici on les lit. */

export const plays = (b: Bet, me: string): boolean => b.from.id === me || b.to.id === me;
export const rivalOf = (b: Bet, me: string): Player => (b.from.id === me ? b.to : b.from);
export const nameIn = (b: Bet, id: string | null): string => (b.from.id === id ? b.from : b.to).pseudo;
export const loserOf = (b: Bet): Player => (b.winner === b.from.id ? b.to : b.from);
export const isLive = (b: Bet): boolean => b.state !== "won" && b.state !== "off";
/** Ce que le perdant doit. null : la dette d'avant est effacée. */
export const dueOf = (b: Bet): Stake | null => (b.erased ? null : b.double ? twice(b.stake) : b.stake);

/** Ce défi attend quelque chose de moi : une réponse, un résultat, mon vote, ou que je voie sa suite. */
export function awaits(b: Bet, me: string, today: string): boolean {
  if (!plays(b, me)) return b.state === "vote" && !b.myVote;
  return b.fresh || (b.state === "sent" && b.to.id === me) || (b.state === "claimed" && b.claimedBy !== me) || (b.state === "on" && b.endsOn <= today);
}
export const toConfirm = (d: Debt, me: string): boolean => d.state === "asked" && d.from.id === me;
/** Combien de choses m'attendent à l'Arène. Une question au groupe n'oblige personne : elle ne compte qu'une fois jouée. */
export const calls = (s: Slate, me: string, today: string): number => s.bets.filter((b) => awaits(b, me, today)).length + s.polls.filter((p) => pollStep(p, me, today) === "say").length;
/** La même chose, avec les dettes à confirmer. */
export const waiting = (s: Slate, me: string, today: string): number => calls(s, me, today) + s.debts.filter((d) => toConfirm(d, me)).length;

/** Ceux qui m'attendent d'abord, puis les autres en cours, les plus proches de la fin en tête. Les finis ferment la marche. */
export function inOrder(bets: readonly Bet[], me: string, today: string): Bet[] {
  const rank = (b: Bet): number => (awaits(b, me, today) ? 0 : isLive(b) ? (plays(b, me) ? 1 : 2) : 3);
  return [...bets].sort((a, b) => rank(a) - rank(b) || (isLive(a) ? a.endsOn.localeCompare(b.endsOn) : b.createdAt - a.createdAt));
}

/** Ce qui change d'un coup d'œil mérite son film : un défi reçu, accepté, ou fini. */
export type Scene = "sent" | "on" | "won";
export const sceneOf = (b: Bet, me: string): Scene | null => (!plays(b, me) || b.state === "claimed" || b.state === "vote" || b.state === "off" ? null : b.state);

/* ── La ceinture ── */
const DAY = 86_400_000;
/** Depuis combien de jours il la porte. */
export const reignDays = (b: Belt, now: number): number => Math.max(0, Math.floor((now - b.since) / DAY));
const shared = (a: string, b: string, groups: readonly Group[]): Group[] => groups.filter((g) => [a, b].every((id) => g.members.some((m) => m.id === id)));
/** Ce qu'une victoire fait de la ceinture. held : l'un des deux la porte. free : personne ne la porte encore. */
export function titleBetween(a: string, b: string, belts: readonly Belt[], groups: readonly Group[]): { held: Belt | null; free: boolean } {
  const ours = shared(a, b, groups);
  return { held: belts.find((x) => [a, b].includes(x.holder.id) && ours.some((g) => g.id === x.group)) ?? null, free: ours.some((g) => !belts.some((x) => x.group === g.id)) };
}
/** Le groupe vote, et le champion n'est pas dans le pari : à égalité, sa voix l'emporte. */
export const hasLastWord = (b: Bet, me: string, belts: readonly Belt[], groups: readonly Group[]): boolean => !plays(b, me) && belts.some((x) => x.holder.id === me && shared(b.from.id, b.to.id, groups).some((g) => g.id === x.group));
/** Celui qui a pris la ceinture en jouant ce pari, ou en voyant l'autre se dérober. */
export const crownedBy = (b: Bet): Player | null => (!b.crown ? null : b.crown === "dodged" || b.winner === b.from.id ? b.from : b.to);

/** Les succès que la vie de l'Arène fait gagner. */
export const winsOf = (s: Slate, me: string): string[] => [
  ...(Object.values(s.records).some(([, theirs]) => theirs > 0) ? ["orage"] : []),
  ...(s.bets.some((b) => b.double && b.winner === me) ? ["eclair"] : []),
  ...(s.belts.some((b) => b.holder.id === me) ? ["fusee"] : []),
];

/* ── Le pari de tout le groupe ── */
/** side : choisir son camp. say : dire ce qui s'est passé. wait : rien à faire. */
export type Step = "side" | "say" | "wait";
export function pollStep(p: Poll, me: string, today: string): Step {
  const mine = p.sides.find((s) => s.id === me);
  if (p.state !== "on") return "wait";
  if (!mine) return p.endsOn >= today && p.sides.every((s) => s.says === null) ? "side" : "wait";
  return p.endsOn <= today && mine.says === null && isPlayed(p) ? "say" : "wait";
}
/** Il y a quelqu'un dans chaque camp. */
export const isPlayed = (p: Poll): boolean => p.sides.some((s) => s.yes) && p.sides.some((s) => !s.yes);

/** L'ardoise : d'un côté ce qu'on me doit, de l'autre ce que je dois. Rien ne se compense. */
export function sides(debts: readonly Debt[], me: string): { owed: Debt[]; owing: Debt[] } {
  return { owed: debts.filter((d) => d.to.id === me), owing: debts.filter((d) => d.from.id === me) };
}
/** Une dette pas encore confirmée ne compte pas. */
export const settledStakes = (debts: readonly Debt[]): Stake[] => debts.filter((d) => d.state === "open").map((d) => d.stake);

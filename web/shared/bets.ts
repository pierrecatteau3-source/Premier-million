import * as z from "zod/mini";

/** Les paris entre amis, et ce qu'on se doit. Aucun euro ne passe par ici : on écrit, puis on se règle entre soi. */
export const MAX_STAKE = 20;
/** Entre deux amis, ce qui est dû et ce qui est en jeu. Au-delà, plus de nouveau pari en euros */
export const MAX_BETWEEN = 50;
export const BET_LENGTH = 120;
export const THING_LENGTH = 30;
/** Ce qui se mise sans argent. Au pluriel, pour les totaux */
export const THINGS: Record<string, string> = { "un verre": "verres", "une pizza": "pizzas", "une bouffe": "bouffes" };

/** Une mise : des euros, ou une chose qui se paie en vrai. */
export type Stake = { euros: number } | { thing: string };

const line = (min: number, max: number, error: string) => z.string().check(z.trim(), z.minLength(min, error), z.maxLength(max), z.regex(/^[^\p{Cc}]*$/u));
const stakeUpTo = (max: number) => z.union([z.strictObject({ euros: z.int().check(z.minimum(1), z.maximum(max)) }), z.strictObject({ thing: line(2, THING_LENGTH, "Dis ce qui est en jeu") })]);
const daySchema = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/), z.refine((d) => !Number.isNaN(Date.parse(d))));

export const betSchema = z.object({ to: z.uuid(), text: line(3, BET_LENGTH, "Écris ton pari d'abord"), stake: stakeUpTo(MAX_STAKE), endsOn: daySchema });
export const answerSchema = z.object({ yes: z.boolean() });
export const resultSchema = z.object({ won: z.boolean() });
export const voteSchema = z.object({ for: z.uuid() });
/** Une dette notée sans pari. `iOwe` : c'est moi qui dois */
export const debtSchema = z.object({ with: z.uuid(), iOwe: z.boolean(), text: line(2, BET_LENGTH, "Dis pourquoi"), stake: stakeUpTo(MAX_BETWEEN) });

export interface Player {
  id: string;
  pseudo: string;
}

/** sent : il attend une réponse. on : en cours. claimed : l'un dit avoir gagné. vote : le groupe tranche. won : fini. off : sans vainqueur */
export type BetState = "sent" | "on" | "claimed" | "vote" | "won" | "off";
export interface Bet {
  id: string;
  from: Player;
  to: Player;
  text: string;
  stake: Stake;
  endsOn: string;
  state: BetState;
  /** Pourquoi il est tombé à l'eau */
  why: "refused" | "silent" | "draw" | "forgotten" | null;
  winner: string | null;
  claimedBy: string | null;
  votes: { from: number; to: number };
  myVote: string | null;
  /** Il a changé depuis la dernière fois que je l'ai ouvert */
  fresh: boolean;
  createdAt: number;
}

export interface Debt {
  id: string;
  /** Celui qui doit, et celui à qui c'est dû */
  from: Player;
  to: Player;
  text: string;
  stake: Stake;
  /** asked : celui qui doit ne l'a pas encore confirmé */
  state: "asked" | "open";
  createdAt: number;
}
export interface Slate {
  bets: Bet[];
  debts: Debt[];
}

/** « 5 € », « une pizza ». */
export const stakeText = (s: Stake): string => ("euros" in s ? `${s.euros}\u00a0€` : s.thing);

/** Le total d'une colonne : les euros ensemble, puis chaque chose comptée. */
export function totalText(stakes: readonly Stake[]): string {
  const euros = stakes.reduce((sum, s) => sum + ("euros" in s ? s.euros : 0), 0);
  const things = new Map<string, number>();
  for (const s of stakes) if ("thing" in s) things.set(s.thing, (things.get(s.thing) ?? 0) + 1);
  const parts = [...(euros || !things.size ? [`${euros}\u00a0€`] : []), ...[...things].map(([name, n]) => (n === 1 ? name : `${n}\u00a0${THINGS[name] ?? `fois ${name}`}`))];
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} et ${parts.at(-1)!}` : parts[0]!;
}

/* ── Notifications ── */
/** Les seuls services qui portent les notifications des navigateurs : le serveur n'écrit à aucune autre adresse. */
const CARRIERS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
const isCarrier = (url: string): boolean => {
  try {
    const { protocol, hostname, port } = new URL(url);
    return protocol === "https:" && !port && CARRIERS.test(hostname);
  } catch {
    return false;
  }
};
export const deviceSchema = z.object({
  endpoint: z.string().check(z.maxLength(1000), z.refine(isCarrier)),
  p256dh: z.string().check(z.regex(/^[\w-]{87}$/)),
  auth: z.string().check(z.regex(/^[\w-]{22}$/)),
});
export const forgetDeviceSchema = z.object({ endpoint: z.string().check(z.maxLength(1000)) });
/** Le jour habituel du versement, et le dernier mois où il est fait. Jamais combien. */
export const reminderSchema = z.object({ day: z.nullable(z.int().check(z.minimum(1), z.maximum(31))), paid: z.nullable(z.string().check(z.regex(/^\d{4}-\d{2}$/))) });
/** Ce qu'une notification ouvre. */
export type Opening = "defis" | "verser";

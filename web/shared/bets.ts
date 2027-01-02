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

const questionSchema = line(3, BET_LENGTH, "Écris ton pari d'abord");

/** `double` : la dette remise en jeu à quitte ou double. La mise est alors celle de la dette */
export const betSchema = z.object({ to: z.uuid(), text: questionSchema, stake: z.optional(stakeUpTo(MAX_STAKE)), endsOn: daySchema, double: z.optional(z.uuid()) }).check(z.refine((b) => !!b.stake !== !!b.double));
export const answerSchema = z.object({ yes: z.boolean() });
export const resultSchema = z.object({ won: z.boolean() });
export const voteSchema = z.object({ for: z.uuid() });
/** Une dette notée sans pari. `iOwe` : c'est moi qui dois */
export const debtSchema = z.object({ with: z.uuid(), iOwe: z.boolean(), text: line(2, BET_LENGTH, "Dis pourquoi"), stake: stakeUpTo(MAX_BETWEEN) });

/** Une question à tout un groupe. `yes` : le camp de celui qui la pose */
export const pollSchema = z.object({ group: z.uuid(), text: questionSchema, stake: stakeUpTo(MAX_STAKE), endsOn: daySchema, yes: z.boolean() });
export const sideSchema = z.object({ yes: z.boolean() });

/** Les chapeaux de la honte, dessinés dans `engine/figures.js`. */
export const HATS = ["ane", "ventouse", "caca", "poulet"] as const;
export type Hat = (typeof HATS)[number];
export const hatSchema = z.object({ victim: z.nullable(z.uuid()), hat: z.enum(HATS) });
/** La photo scotchée sur la statue : un petit JPEG, en base 64. */
export const PHOTO_WIDTH = 452;
export const PHOTO_HEIGHT = 480;
export const photoSchema = z.object({ photo: z.nullable(z.string().check(z.maxLength(200_000), z.regex(/^\/9j\/[A-Za-z0-9+/]+={0,2}$/))) });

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
  /** Une dette y est jouée à quitte ou double. `erased` : celui qui devait a gagné, il ne doit plus rien */
  double: boolean;
  erased: boolean;
  /** Ce que ce pari a fait de la ceinture. first : elle était libre. taken : prise au champion. dodged : deux défis refusés de suite */
  crown: "first" | "taken" | "dodged" | null;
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
  /** Le pari qui l'a créée */
  bet: string | null;
  /** Un quitte ou double est en cours dessus */
  doubling: boolean;
  createdAt: number;
}

/** La ceinture d'un groupe. Elle se prend en battant celui qui la porte. */
export interface Belt {
  group: string;
  holder: Player;
  since: number;
  defenses: number;
  /** Les défis refusés de suite. Au deuxième, elle change de mains */
  refused: number;
  victim: string | null;
  hat: Hat | null;
  /** Le moment où la photo a été scotchée */
  photo: number | null;
}
/** Sans défense pendant ce temps, la ceinture est remise en jeu. */
export const BELT_DAYS = 30;

/** La question d'un groupe. on : on prend parti, puis on dit ce qui s'est passé. done : fini. off : sans résultat */
export interface Poll {
  id: string;
  group: string;
  from: Player;
  text: string;
  stake: Stake;
  endsOn: string;
  state: "on" | "done" | "off";
  answer: boolean | null;
  /** Chacun, son camp, et ce qu'il dit du résultat */
  sides: (Player & { yes: boolean; says: boolean | null })[];
  createdAt: number;
}

export interface Slate {
  bets: Bet[];
  debts: Debt[];
  polls: Poll[];
  belts: Belt[];
  /** Mes victoires, puis celles de chaque ami */
  records: Record<string, [mine: number, theirs: number]>;
}

/** « 5 € », « une pizza ». */
export const stakeText = (s: Stake): string => ("euros" in s ? `${s.euros}\u00a0€` : s.thing);

const DOUBLES: Record<string, string> = Object.fromEntries(Object.entries(THINGS).map(([one, many]) => [one, `deux ${many}`]));
const HALVES: Record<string, string> = Object.fromEntries(Object.entries(DOUBLES).map(([one, two]) => [two, one]));
/** La chose toute simple derrière une mise doublée, et combien il y en a. */
export const unfold = (thing: string): [name: string, count: number] => (HALVES[thing] ? [HALVES[thing], 2] : [thing, 1]);
/** « 10 € » devient « 20 € », « une pizza » devient « deux pizzas ». */
export const twice = (s: Stake): Stake => ("euros" in s ? { euros: s.euros * 2 } : { thing: DOUBLES[s.thing] ?? `deux fois ${s.thing}` });
/** Une dette se double tant que la mise reste permise, et une chose une seule fois. */
export const canDouble = (d: Pick<Debt, "stake" | "state" | "doubling">): boolean => d.state === "open" && !d.doubling && ("euros" in d.stake ? d.stake.euros <= MAX_STAKE : !d.stake.thing.startsWith("deux "));

/** Le total d'une colonne : les euros ensemble, puis chaque chose comptée. */
export function totalText(stakes: readonly Stake[]): string {
  const euros = stakes.reduce((sum, s) => sum + ("euros" in s ? s.euros : 0), 0);
  const things = new Map<string, number>();
  for (const s of stakes) {
    if (!("thing" in s)) continue;
    const [name, n] = unfold(s.thing);
    things.set(name, (things.get(name) ?? 0) + n);
  }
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

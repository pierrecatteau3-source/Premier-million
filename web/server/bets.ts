import { Hono } from "hono";
import { answerSchema, betSchema, debtSchema, MAX_BETWEEN, resultSchema, stakeText, voteSchema, type Bet, type BetState, type Debt, type Slate, type Stake } from "@shared/bets";
import { readBody, UserError, type AppEnv, type Ctx } from "./env";
import { after, notify, type Notice } from "./push";
import { countAttempt, DAY, HOUR } from "./security";
import { requireSession } from "./session";

type Env = AppEnv["Bindings"];
/** Sans réponse, un défi tombe ; une victoire annoncée est acceptée ; un vote se clôt ; un pari oublié s'efface. */
const WAIT: Record<Exclude<BetState, "won" | "off">, number> = { sent: 3 * DAY, on: 30 * DAY, claimed: 7 * DAY, vote: 2 * DAY };
const LIVE = "('sent', 'on', 'claimed', 'vote')";

/** Le jour et le mois à Paris : le serveur, lui, vit à l'heure de Londres. */
export const parisDay = (now: number): string => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

interface BetRow {
  id: string;
  from_id: string;
  to_id: string;
  from_pseudo: string;
  to_pseudo: string;
  text: string;
  euros: number | null;
  thing: string | null;
  ends_on: string;
  state: BetState;
  why: Bet["why"];
  winner_id: string | null;
  claimed_by: string | null;
  nudges: number;
  seen_from: number;
  seen_to: number;
  created_at: number;
  votes_from: number;
  votes_to: number;
  my_vote: string | null;
}
const stakeOf = (r: { euros: number | null; thing: string | null }): Stake => (r.euros === null ? { thing: r.thing ?? "" } : { euros: r.euros });
const columns = (s: Stake): [number | null, string | null] => ("euros" in s ? [s.euros, null] : [null, s.thing]);

const SELECT = `SELECT b.*, f.pseudo AS from_pseudo, t.pseudo AS to_pseudo,
  (SELECT COUNT(*) FROM votes v WHERE v.bet_id = b.id AND v.for_id = b.from_id) AS votes_from,
  (SELECT COUNT(*) FROM votes v WHERE v.bet_id = b.id AND v.for_id = b.to_id) AS votes_to,
  (SELECT for_id FROM votes v WHERE v.bet_id = b.id AND v.user_id = ?1) AS my_vote
  FROM bets b JOIN users f ON f.id = b.from_id JOIN users t ON t.id = b.to_id`;
/** Ceux qui partagent un groupe avec les deux joueurs : ils voient le pari, et tranchent en cas de désaccord. */
const WITNESSES = "SELECT w.user_id FROM members a JOIN members b ON b.group_id = a.group_id JOIN members w ON w.group_id = a.group_id WHERE a.user_id = ? AND b.user_id = ? AND w.user_id NOT IN (a.user_id, b.user_id)";

const witnesses = async (env: Env, r: BetRow): Promise<string[]> => [...new Set((await env.DB.prepare(WITNESSES).bind(r.from_id, r.to_id).all<{ user_id: string }>()).results.map((w) => w.user_id))];
const other = (r: BetRow, id: string): string => (r.from_id === id ? r.to_id : r.from_id);
const pseudoOf = (r: BetRow, id: string): string => (r.from_id === id ? r.from_pseudo : r.to_pseudo);

function shown(r: BetRow, me: string): Bet {
  const plays = r.from_id === me || r.to_id === me;
  return {
    id: r.id, from: { id: r.from_id, pseudo: r.from_pseudo }, to: { id: r.to_id, pseudo: r.to_pseudo }, text: r.text, stake: stakeOf(r), endsOn: r.ends_on, state: r.state, why: r.why,
    winner: r.winner_id, claimedBy: r.claimed_by, votes: { from: r.votes_from, to: r.votes_to }, myVote: r.my_vote, fresh: plays && !(r.from_id === me ? r.seen_from : r.seen_to), createdAt: r.created_at,
  };
}

/* ── Les étapes d'un pari ── */
interface Step {
  state: BetState;
  why?: Bet["why"];
  winner?: string;
  claimedBy?: string;
  until?: number;
  /** Celui qui vient d'agir : lui a déjà vu */
  by?: string;
}
/** Fait avancer un pari, une seule fois même si deux demandes arrivent ensemble. Un pari gagné s'écrit dans l'ardoise du perdant. */
async function move(env: Env, r: BetRow, to: Step, now: number): Promise<boolean> {
  const [done] = await env.DB.batch([
    env.DB.prepare("UPDATE bets SET state = ?1, why = ?2, winner_id = ?3, claimed_by = ?4, until = ?5, seen_from = (from_id = ?6), seen_to = (to_id = ?6) WHERE id = ?7 AND state = ?8")
      .bind(to.state, to.why ?? null, to.winner ?? null, to.claimedBy ?? null, to.until ?? null, to.by ?? "", r.id, r.state),
    env.DB.prepare(
      `INSERT OR IGNORE INTO debts (id, from_id, to_id, text, euros, thing, state, bet_id, created_at)
       SELECT ?1, CASE WHEN winner_id = from_id THEN to_id ELSE from_id END, winner_id, text, euros, thing, 'open', id, ?2 FROM bets WHERE id = ?3 AND state = 'won'`,
    ).bind(crypto.randomUUID(), now, r.id),
  ]);
  return !!done?.meta.changes;
}

const say = (to: string, title: string, body: string, r: { id: string }): Notice => ({ to, title, body, open: "defis", tag: r.id });
const won = (r: BetRow, winner: string, by?: string): Notice[] => {
  const loser = other(r, winner);
  const stake = stakeText(stakeOf(r));
  return [say(winner, "Gagné !", `${pseudoOf(r, loser)} te doit ${stake}. « ${r.text} »`, r), say(loser, "Perdu", `Tu dois ${stake} à ${pseudoOf(r, winner)}. « ${r.text} »`, r)].filter((n) => n.to !== by);
};

async function win(env: Env, r: BetRow, winner: string, now: number, by?: string): Promise<Notice[]> {
  return (await move(env, r, { state: "won", winner, ...(by && { by }) }, now)) ? won(r, winner, by) : [];
}

/** Compte les voix. Sans majorité, le pari est annulé : personne ne doit rien. */
async function tally(env: Env, r: BetRow, now: number): Promise<Notice[]> {
  if (r.votes_from !== r.votes_to) return win(env, r, r.votes_from > r.votes_to ? r.from_id : r.to_id, now);
  await move(env, r, { state: "off", why: "draw" }, now);
  return [];
}

/** Tout ce que le temps a tranché. Passe à chaque lecture et chaque jour. */
export async function settleDue(env: Env, now = Date.now()): Promise<Notice[]> {
  const { results } = await env.DB.prepare(`${SELECT} WHERE b.state IN ${LIVE} AND b.until <= ?2 LIMIT 40`).bind("", now).all<BetRow>();
  const out: Notice[] = [];
  for (const r of results) {
    if (r.state === "vote") out.push(...(await tally(env, r, now)));
    else if (r.state === "claimed") out.push(...(await win(env, r, r.claimed_by!, now)));
    else await move(env, r, { state: "off", why: r.state === "sent" ? "silent" : "forgotten" }, now);
  }
  return out;
}

/** Le soir de la date prévue, puis trois jours plus tard : il reste à dire qui a gagné. */
export async function askResults(env: Env, now = Date.now()): Promise<Notice[]> {
  const { results } = await env.DB.prepare(`${SELECT} WHERE b.state = 'on' AND ((b.nudges = 0 AND b.ends_on <= ?2) OR (b.nudges = 1 AND b.ends_on <= ?3)) LIMIT 20`).bind("", parisDay(now), parisDay(now - 3 * DAY)).all<BetRow>();
  if (results.length) await env.DB.batch(results.map((r) => env.DB.prepare("UPDATE bets SET nudges = nudges + 1 WHERE id = ?").bind(r.id)));
  return results.flatMap((r) => [r.from_id, r.to_id].map((id) => say(id, "Alors, qui a gagné ?", `Contre ${pseudoOf(r, other(r, id))} : « ${r.text} »`, r)));
}

/** Le jour habituel du versement, s'il n'est pas déjà fait. Un mois court rappelle son dernier jour. */
export async function remindSaving(env: Env, now = Date.now()): Promise<Notice[]> {
  const today = parisDay(now);
  const month = today.slice(0, 7);
  const day = Number(today.slice(8));
  const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  const { results } = await env.DB.prepare(
    `UPDATE users SET reminded_month = ?1 WHERE id IN (SELECT user_id FROM devices) AND (saving_day = ?2 OR (?2 = ?3 AND saving_day > ?3)) AND COALESCE(paid_month, '') < ?1 AND COALESCE(reminded_month, '') < ?1 RETURNING id`,
  )
    .bind(month, day, last)
    .all<{ id: string }>();
  return results.map(({ id }) => ({ to: id, title: "C'est le jour de ton versement", body: "Une fois que c'est fait, touche « J'ai versé ».", open: "verser" as const, tag: "versement" }));
}

/* ── Les demandes ── */
async function read(c: Ctx): Promise<BetRow> {
  const row = await c.env.DB.prepare(`${SELECT} WHERE b.id = ?2`).bind(c.get("user").id, c.req.param("id") ?? "").first<BetRow>();
  if (!row) throw new UserError(404, "Ce défi n'existe plus");
  return row;
}
async function readMine(c: Ctx): Promise<BetRow> {
  const row = await read(c);
  const { id } = c.get("user");
  if (row.from_id !== id && row.to_id !== id) throw new UserError(403, "Ce défi n'est pas le tien");
  return row;
}
const late = (): UserError => new UserError(409, "Ce défi a changé entre-temps. Rouvre-le.");

async function requireFriend(c: Ctx, id: string): Promise<void> {
  const me = c.get("user").id;
  const row = id === me ? null : await c.env.DB.prepare("SELECT 1 FROM members a JOIN members b ON b.group_id = a.group_id WHERE a.user_id = ? AND b.user_id = ?").bind(me, id).first();
  if (!row) throw new UserError(403, "Il faut partager un groupe avec cette personne");
}

export const bets = new Hono<AppEnv>();
bets.use(requireSession);

bets.get("/", async (c) => {
  const notices = await settleDue(c.env);
  const { id } = c.get("user");
  const [list, debts] = await Promise.all([
    c.env.DB.prepare(`${SELECT} WHERE b.from_id = ?1 OR b.to_id = ?1 OR (b.state IN ('on', 'claimed', 'vote') AND ?1 IN (${WITNESSES.replace("a.user_id = ? AND b.user_id = ?", "a.user_id = f.id AND b.user_id = t.id")})) ORDER BY b.created_at DESC LIMIT 100`).bind(id).all<BetRow>(),
    c.env.DB.prepare("SELECT d.*, f.pseudo AS from_pseudo, t.pseudo AS to_pseudo FROM debts d JOIN users f ON f.id = d.from_id JOIN users t ON t.id = d.to_id WHERE (d.from_id = ?1 OR d.to_id = ?1) AND d.state <> 'paid' ORDER BY d.created_at DESC")
      .bind(id)
      .all<{ id: string; from_id: string; to_id: string; from_pseudo: string; to_pseudo: string; text: string; euros: number | null; thing: string | null; state: Debt["state"]; created_at: number }>(),
  ]);
  await after(c, notify(c.env, notices));
  const slate: Slate = {
    bets: list.results.map((r) => shown(r, id)),
    debts: debts.results.map((d) => ({ id: d.id, from: { id: d.from_id, pseudo: d.from_pseudo }, to: { id: d.to_id, pseudo: d.to_pseudo }, text: d.text, stake: stakeOf(d), state: d.state, createdAt: d.created_at })),
  };
  return c.json(slate);
});

bets.post("/", async (c) => {
  const { to, text, stake, endsOn } = await readBody(c, betSchema);
  const user = c.get("user");
  const now = Date.now();
  await countAttempt(c, `bet:${user.id}`, 30, HOUR);
  await requireFriend(c, to);
  const today = parisDay(now);
  if (endsOn < today || endsOn > parisDay(now + 366 * DAY)) throw new UserError(400, "Choisis une date d'ici un an");
  const id = crypto.randomUUID();
  const [euros, thing] = columns(stake);
  /* Le plafond se vérifie en écrivant : deux défis envoyés ensemble ne passent pas à côté */
  const done = await c.env.DB.prepare(
    `INSERT INTO bets (id, from_id, to_id, text, euros, thing, ends_on, state, until, created_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, 'sent', ?8, ?9 WHERE ?5 IS NULL OR ?5
       + (SELECT COALESCE(SUM(euros), 0) FROM bets WHERE state IN ${LIVE} AND ((from_id = ?2 AND to_id = ?3) OR (from_id = ?3 AND to_id = ?2)))
       + (SELECT COALESCE(SUM(euros), 0) FROM debts WHERE state <> 'paid' AND ((from_id = ?2 AND to_id = ?3) OR (from_id = ?3 AND to_id = ?2))) <= ${MAX_BETWEEN}`,
  )
    .bind(id, user.id, to, text, euros, thing, endsOn, now + WAIT.sent, now)
    .run();
  if (!done.meta.changes) throw new UserError(409, `Vous avez déjà ${MAX_BETWEEN} € en jeu ou à régler entre vous. Réglez d'abord, ou pariez une pizza.`);
  await after(c, notify(c.env, [say(to, `${user.pseudo} te défie`, `« ${text} » Mise : ${stakeText(stake)}`, { id })]));
  return c.json({ id }, 201);
});

/** Accepter ou refuser. Celui qui a lancé le défi peut le reprendre tant que personne n'a répondu. */
bets.post("/:id/answer", async (c) => {
  const { yes } = await readBody(c, answerSchema);
  const row = await readMine(c);
  const user = c.get("user");
  if (row.state !== "sent" || (yes && row.to_id !== user.id)) throw late();
  const until = Date.parse(row.ends_on) + WAIT.on;
  if (!(await move(c.env, row, yes ? { state: "on", until, by: user.id } : { state: "off", why: "refused", by: user.id }, Date.now()))) throw late();
  if (yes) await after(c, notify(c.env, [say(row.from_id, `${user.pseudo} accepte ton défi`, `« ${row.text} » Mise : ${stakeText(stakeOf(row))}`, row)]));
  return c.body(null, 204);
});

/** « J'ai perdu » clôt le pari. « J'ai gagné » attend l'accord de l'autre ; s'il dit la même chose, le groupe tranche. */
bets.post("/:id/result", async (c) => {
  const mine = await readBody(c, resultSchema);
  const row = await readMine(c);
  const user = c.get("user");
  const rival = other(row, user.id);
  const now = Date.now();
  if ((row.state !== "on" && row.state !== "claimed") || (row.claimed_by === user.id && mine.won)) throw late();
  let notices: Notice[] = [];
  if (!mine.won) notices = await win(c.env, row, rival, now, user.id);
  else if (row.state === "on") {
    if (!(await move(c.env, row, { state: "claimed", claimedBy: user.id, until: now + WAIT.claimed, by: user.id }, now))) throw late();
    notices = [say(rival, `${user.pseudo} dit que tu as perdu`, `« ${row.text} » D'accord, ou pas ?`, row)];
  } else {
    const judges = await witnesses(c.env, row);
    if (!(await move(c.env, row, judges.length ? { state: "vote", until: now + WAIT.vote, by: user.id } : { state: "off", why: "draw", by: user.id }, now))) throw late();
    notices = judges.map((id) => say(id, "À toi de trancher", `${row.from_pseudo} contre ${row.to_pseudo} : « ${row.text} »`, row));
  }
  await after(c, notify(c.env, notices));
  return c.body(null, 204);
});

bets.post("/:id/vote", async (c) => {
  const vote = await readBody(c, voteSchema);
  const row = await read(c);
  const { id } = c.get("user");
  const judges = await witnesses(c.env, row);
  if (!judges.includes(id)) throw new UserError(403, "Ce vote ne te concerne pas");
  if (row.state !== "vote" || (vote.for !== row.from_id && vote.for !== row.to_id)) throw late();
  await c.env.DB.prepare("INSERT INTO votes (bet_id, user_id, for_id) VALUES (?, ?, ?) ON CONFLICT (bet_id, user_id) DO UPDATE SET for_id = excluded.for_id").bind(row.id, id, vote.for).run();
  const now = await read(c);
  /* Plus besoin d'attendre quand tout le monde a voté */
  if (now.votes_from + now.votes_to >= judges.length) await after(c, notify(c.env, await tally(c.env, now, Date.now())));
  return c.body(null, 204);
});

bets.post("/:id/seen", async (c) => {
  const row = await readMine(c);
  await c.env.DB.prepare(`UPDATE bets SET ${row.from_id === c.get("user").id ? "seen_from" : "seen_to"} = 1 WHERE id = ?`).bind(row.id).run();
  return c.body(null, 204);
});

export const debts = new Hono<AppEnv>();
debts.use(requireSession);

/** Une dette sans pari. Ce que je dois s'écrit tout de suite ; ce qu'on me doit attend l'accord de l'autre. */
debts.post("/", async (c) => {
  const { with: friend, iOwe, text, stake } = await readBody(c, debtSchema);
  const { id } = c.get("user");
  await countAttempt(c, `debt:${id}`, 30, HOUR);
  await requireFriend(c, friend);
  const [euros, thing] = columns(stake);
  await c.env.DB.prepare("INSERT INTO debts (id, from_id, to_id, text, euros, thing, state, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), iOwe ? id : friend, iOwe ? friend : id, text, euros, thing, iOwe ? "open" : "asked", Date.now()).run();
  return c.body(null, 204);
});

debts.post("/:id/accept", async (c) => {
  await c.env.DB.prepare("UPDATE debts SET state = 'open' WHERE id = ? AND from_id = ? AND state = 'asked'").bind(c.req.param("id"), c.get("user").id).run();
  return c.body(null, 204);
});

/** « Réglé » : seul celui qui est payé le dit. Celui qui doit peut seulement refuser une dette qu'il n'a pas confirmée. */
debts.post("/:id/settle", async (c) => {
  const done = await c.env.DB.prepare("UPDATE debts SET state = 'paid' WHERE id = ?1 AND (to_id = ?2 OR (from_id = ?2 AND state = 'asked'))").bind(c.req.param("id"), c.get("user").id).run();
  if (!done.meta.changes) throw new UserError(403, "C'est à celui qui est payé de le dire");
  return c.body(null, 204);
});

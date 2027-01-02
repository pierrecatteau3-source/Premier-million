import { Hono } from "hono";
import type { D1PreparedStatement } from "@cloudflare/workers-types";
import { answerSchema, betSchema, canDouble, debtSchema, MAX_BETWEEN, resultSchema, stakeText, twice, voteSchema, type Bet, type BetState, type Debt, type Slate } from "@shared/bets";
import { afterDodge, afterWin, afterYes, beltsOf, freeBelts, lastWord } from "./belts";
import { readBody, UserError, type AppEnv, type Ctx } from "./env";
import { askPolls, pollsOf, settlePolls } from "./polls";
import { after, notify, type Notice } from "./push";
import { countAttempt, DAY, HOUR } from "./security";
import { requireSession } from "./session";
import { between, checkDay, columns, LIVE, parisDay, requireFriend, stakeOf, tooMuch } from "./stakes";

type Env = AppEnv["Bindings"];
/** Sans réponse, un défi tombe ; une victoire annoncée est acceptée ; un vote se clôt ; un pari oublié s'efface. */
const WAIT: Record<Exclude<BetState, "won" | "off">, number> = { sent: 3 * DAY, on: 30 * DAY, claimed: 7 * DAY, vote: 2 * DAY };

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
  double_of: string | null;
  erased: number;
  crown: Bet["crown"];
  created_at: number;
  votes_from: number;
  votes_to: number;
  my_vote: string | null;
}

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
    winner: r.winner_id, claimedBy: r.claimed_by, votes: { from: r.votes_from, to: r.votes_to }, myVote: r.my_vote, fresh: plays && !(r.from_id === me ? r.seen_from : r.seen_to), double: !!r.double_of, erased: r.erased === 1, crown: r.crown, createdAt: r.created_at,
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
/** La fin d'un pari dans l'ardoise. À quitte ou double, la dette d'avant s'efface ou double ; sinon, le perdant en a une nouvelle. */
function write(env: Env, r: BetRow, winner: string, stamp: string, now: number): D1PreparedStatement[] {
  const moved = "EXISTS (SELECT 1 FROM bets WHERE id = ?1 AND stamp = ?2)";
  if (!r.double_of)
    return [
      env.DB.prepare(`INSERT OR IGNORE INTO debts (id, from_id, to_id, text, euros, thing, state, bet_id, created_at) SELECT ?3, ?4, ?5, text, euros, thing, 'open', id, ?6 FROM bets WHERE id = ?1 AND stamp = ?2`)
        .bind(r.id, stamp, crypto.randomUUID(), other(r, winner), winner, now),
    ];
  const [euros, thing] = columns(twice(stakeOf(r)));
  return [
    env.DB.prepare("UPDATE bets SET erased = 1 WHERE id = ?1 AND stamp = ?2 AND EXISTS (SELECT 1 FROM debts WHERE id = ?3 AND from_id = ?4)").bind(r.id, stamp, r.double_of, winner),
    env.DB.prepare(`UPDATE debts SET state = 'paid' WHERE id = ?3 AND from_id = ?4 AND ${moved}`).bind(r.id, stamp, r.double_of, winner),
    env.DB.prepare(`UPDATE debts SET euros = ?5, thing = ?6, text = ?7, bet_id = ?1, created_at = ?8 WHERE id = ?3 AND to_id = ?4 AND ${moved}`).bind(r.id, stamp, r.double_of, winner, euros, thing, r.text, now),
  ];
}

/** Fait avancer un pari, une seule fois même si deux demandes arrivent ensemble. L'ardoise et la ceinture suivent, d'un bloc. */
async function move(env: Env, r: BetRow, to: Step, now: number): Promise<boolean> {
  const stamp = crypto.randomUUID();
  /* Un défi repris par celui qui l'a lancé n'est pas une dérobade */
  const dodged = to.state === "off" && r.state === "sent" && to.by !== r.from_id;
  const [done] = await env.DB.batch([
    env.DB.prepare("UPDATE bets SET state = ?1, why = ?2, winner_id = ?3, claimed_by = ?4, until = ?5, seen_from = (from_id = ?6), seen_to = (to_id = ?6), stamp = ?9 WHERE id = ?7 AND state = ?8")
      .bind(to.state, to.why ?? null, to.winner ?? null, to.claimedBy ?? null, to.until ?? null, to.by ?? "", r.id, r.state, stamp),
    ...(to.winner ? [...write(env, r, to.winner, stamp, now), ...afterWin(env, to.winner, other(r, to.winner), r.id, stamp, now)] : []),
    ...(dodged ? afterDodge(env, r.from_id, r.to_id, r.id, stamp, now) : []),
    ...(to.state === "on" ? afterYes(env, r.from_id, r.to_id, r.id, stamp) : []),
  ]);
  return !!done?.meta.changes;
}

const say = (to: string, title: string, body: string, r: { id: string }): Notice => ({ to, title, body, open: "defis", tag: r.id });
/** Ce que le pari a changé en se terminant. */
const outcome = async (env: Env, r: BetRow): Promise<Pick<BetRow, "crown" | "erased">> => (await env.DB.prepare("SELECT crown, erased FROM bets WHERE id = ?").bind(r.id).first<Pick<BetRow, "crown" | "erased">>())!;

async function win(env: Env, r: BetRow, winner: string, now: number, by?: string): Promise<Notice[]> {
  if (!(await move(env, r, { state: "won", winner, ...(by && { by }) }, now))) return [];
  const loser = other(r, winner);
  const { crown, erased } = await outcome(env, r);
  const stake = stakeText(r.double_of ? twice(stakeOf(r)) : stakeOf(r));
  const [up, down] = erased ? [`Ta dette envers ${pseudoOf(r, loser)} est effacée.`, `${pseudoOf(r, winner)} ne te doit plus rien.`] : [`${pseudoOf(r, loser)} te doit ${stake}.`, `Tu dois ${stake} à ${pseudoOf(r, winner)}.`];
  return [
    say(winner, crown ? "Gagné, et la ceinture est à toi !" : "Gagné !", `${up} « ${r.text} »`, r),
    say(loser, crown === "taken" ? "Perdu, et la ceinture avec" : "Perdu", `${down} « ${r.text} »`, r),
  ].filter((n) => n.to !== by);
}

/** Un défi sans oui : personne ne doit rien, mais un champion qui se dérobe deux fois de suite rend la ceinture. */
async function drop(env: Env, r: BetRow, why: "refused" | "silent", now: number, by?: string): Promise<Notice[] | null> {
  if (!(await move(env, r, { state: "off", why, ...(by && { by }) }, now))) return null;
  if ((await outcome(env, r)).crown !== "dodged") return [];
  return [say(r.from_id, "La ceinture est à toi !", `${r.to_pseudo} a laissé passer deux défis de suite.`, r), say(r.to_id, "Tu perds la ceinture", `Deux défis de suite sans dire oui. ${r.from_pseudo} la récupère.`, r)].filter((n) => n.to !== by);
}

/** Compte les voix. À égalité, celle du champion l'emporte ; sans elle, le pari est annulé et personne ne doit rien. */
async function tally(env: Env, r: BetRow, now: number): Promise<Notice[]> {
  const winner = r.votes_from === r.votes_to ? await lastWord(env, r.from_id, r.to_id, r.id) : r.votes_from > r.votes_to ? r.from_id : r.to_id;
  if (winner) return win(env, r, winner, now);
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
    else if (r.state === "sent") out.push(...((await drop(env, r, "silent", now)) ?? []));
    else await move(env, r, { state: "off", why: "forgotten" }, now);
  }
  await freeBelts(env, now);
  return [...out, ...(await settlePolls(env, now))];
}

/** Le soir de la date prévue, puis trois jours plus tard : il reste à dire qui a gagné. */
export async function askResults(env: Env, now = Date.now()): Promise<Notice[]> {
  const { results } = await env.DB.prepare(`${SELECT} WHERE b.state = 'on' AND ((b.nudges = 0 AND b.ends_on <= ?2) OR (b.nudges = 1 AND b.ends_on <= ?3)) LIMIT 20`).bind("", parisDay(now), parisDay(now - 3 * DAY)).all<BetRow>();
  if (results.length) await env.DB.batch(results.map((r) => env.DB.prepare("UPDATE bets SET nudges = nudges + 1 WHERE id = ?").bind(r.id)));
  return [...results.flatMap((r) => [r.from_id, r.to_id].map((id) => say(id, "Alors, qui a gagné ?", `Contre ${pseudoOf(r, other(r, id))} : « ${r.text} »`, r))), ...(await askPolls(env, now))];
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

export const bets = new Hono<AppEnv>();
bets.use(requireSession);

bets.get("/", async (c) => {
  const notices = await settleDue(c.env);
  const { id } = c.get("user");
  const [list, debts, scores, belts, polls] = await Promise.all([
    c.env.DB.prepare(`${SELECT} WHERE b.from_id = ?1 OR b.to_id = ?1 OR (b.state IN ('on', 'claimed', 'vote') AND ?1 IN (${WITNESSES.replace("a.user_id = ? AND b.user_id = ?", "a.user_id = f.id AND b.user_id = t.id")})) ORDER BY b.created_at DESC LIMIT 100`).bind(id).all<BetRow>(),
    c.env.DB.prepare(`SELECT d.*, f.pseudo AS from_pseudo, t.pseudo AS to_pseudo, EXISTS (SELECT 1 FROM bets b WHERE b.double_of = d.id AND b.state IN ${LIVE}) AS doubling FROM debts d JOIN users f ON f.id = d.from_id JOIN users t ON t.id = d.to_id WHERE (d.from_id = ?1 OR d.to_id = ?1) AND d.state <> 'paid' ORDER BY d.created_at DESC`)
      .bind(id)
      .all<{ id: string; from_id: string; to_id: string; from_pseudo: string; to_pseudo: string; text: string; euros: number | null; thing: string | null; state: Debt["state"]; bet_id: string | null; doubling: number; created_at: number }>(),
    c.env.DB.prepare("SELECT CASE WHEN from_id = ?1 THEN to_id ELSE from_id END AS friend, SUM(winner_id = ?1) AS mine, SUM(winner_id <> ?1) AS theirs FROM bets WHERE state = 'won' AND (from_id = ?1 OR to_id = ?1) GROUP BY friend").bind(id).all<{ friend: string; mine: number; theirs: number }>(),
    beltsOf(c.env, id),
    pollsOf(c.env, id),
  ]);
  await after(c, notify(c.env, notices));
  const slate: Slate = {
    bets: list.results.map((r) => shown(r, id)),
    debts: debts.results.map((d) => ({ id: d.id, from: { id: d.from_id, pseudo: d.from_pseudo }, to: { id: d.to_id, pseudo: d.to_pseudo }, text: d.text, stake: stakeOf(d), state: d.state, bet: d.bet_id, doubling: d.doubling === 1, createdAt: d.created_at })),
    polls,
    belts,
    records: Object.fromEntries(scores.results.map((r) => [r.friend, [r.mine, r.theirs]])),
  };
  return c.json(slate);
});

/** La dette remise en jeu : elle doit être entre nous, confirmée, et pas déjà jouée. */
async function readDebt(c: Ctx, debt: string, me: string, friend: string) {
  const row = await c.env.DB.prepare(`SELECT euros, thing, state, EXISTS (SELECT 1 FROM bets WHERE double_of = ?1 AND state IN ${LIVE}) AS doubling FROM debts WHERE id = ?1 AND ((from_id = ?2 AND to_id = ?3) OR (from_id = ?3 AND to_id = ?2))`)
    .bind(debt, me, friend)
    .first<{ euros: number | null; thing: string | null; state: Debt["state"]; doubling: number }>();
  if (!row || !canDouble({ stake: stakeOf(row), state: row.state, doubling: row.doubling === 1 })) throw new UserError(409, "Cette dette ne peut plus se jouer à quitte ou double");
  return stakeOf(row);
}

bets.post("/", async (c) => {
  const { to, text, stake: chosen, endsOn, double } = await readBody(c, betSchema);
  const user = c.get("user");
  const now = Date.now();
  await countAttempt(c, `bet:${user.id}`, 30, HOUR);
  await requireFriend(c, to);
  checkDay(endsOn, now);
  const stake = double ? await readDebt(c, double, user.id, to) : chosen!;
  const id = crypto.randomUUID();
  const [euros, thing] = columns(stake);
  /* Le plafond se vérifie en écrivant : deux défis envoyés ensemble ne passent pas à côté */
  const done = await c.env.DB.prepare(
    `INSERT INTO bets (id, from_id, to_id, text, euros, thing, ends_on, state, until, double_of, created_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, 'sent', ?8, ?9, ?10
     WHERE (?5 IS NULL OR ?5 + ${between("?2", "?3")} <= ${MAX_BETWEEN}) AND (?9 IS NULL OR NOT EXISTS (SELECT 1 FROM bets WHERE double_of = ?9 AND state IN ${LIVE}))`,
  )
    .bind(id, user.id, to, text, euros, thing, endsOn, now + WAIT.sent, double ?? null, now)
    .run();
  if (!done.meta.changes) throw tooMuch();
  await after(c, notify(c.env, [say(to, double ? `${user.pseudo} te propose quitte ou double` : `${user.pseudo} te défie`, `« ${text} » Mise : ${stakeText(stake)}`, { id })]));
  return c.json({ id }, 201);
});

/** Accepter ou refuser. Celui qui a lancé le défi peut le reprendre tant que personne n'a répondu. */
bets.post("/:id/answer", async (c) => {
  const { yes } = await readBody(c, answerSchema);
  const row = await readMine(c);
  const user = c.get("user");
  if (row.state !== "sent" || (yes && row.to_id !== user.id)) throw late();
  const now = Date.now();
  if (!yes) {
    const notices = await drop(c.env, row, "refused", now, user.id);
    if (!notices) throw late();
    await after(c, notify(c.env, notices));
    return c.body(null, 204);
  }
  if (!(await move(c.env, row, { state: "on", until: Date.parse(row.ends_on) + WAIT.on, by: user.id }, now))) throw late();
  await after(c, notify(c.env, [say(row.from_id, `${user.pseudo} accepte ton défi`, `« ${row.text} » Mise : ${stakeText(stakeOf(row))}`, row)]));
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
  const id = c.req.param("id");
  const playing = await c.env.DB.prepare(`SELECT 1 FROM bets WHERE double_of = ? AND state IN ${LIVE}`).bind(id).first();
  if (playing) throw new UserError(409, "Cette dette se joue à quitte ou double. Attends la fin du pari.");
  const done = await c.env.DB.prepare("UPDATE debts SET state = 'paid' WHERE id = ?1 AND (to_id = ?2 OR (from_id = ?2 AND state = 'asked'))").bind(id, c.get("user").id).run();
  if (!done.meta.changes) throw new UserError(403, "C'est à celui qui est payé de le dire");
  return c.body(null, 204);
});

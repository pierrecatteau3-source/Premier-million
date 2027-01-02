import { Hono } from "hono";
import { MAX_BETWEEN, pollSchema, sideSchema, stakeText, type Poll } from "@shared/bets";
import { readBody, UserError, type AppEnv, type Ctx } from "./env";
import { after, notify, type Notice } from "./push";
import { countAttempt, DAY, HOUR } from "./security";
import { requireSession } from "./session";
import { between, checkDay, columns, parisDay, requireMember, stakeOf, tooMuch } from "./stakes";

/* Le pari de tout un groupe : une question, deux camps. Les perdants paient, les gagnants se partagent. */
type Env = AppEnv["Bindings"];
/** Après la date prévue, le temps de dire ce qui s'est passé. */
const SAY = 7;

interface PollRow {
  id: string;
  group_id: string;
  from_id: string;
  pseudo: string;
  text: string;
  euros: number | null;
  thing: string | null;
  ends_on: string;
  state: Poll["state"];
  answer: number | null;
  created_at: number;
}
interface SideRow {
  poll_id: string;
  user_id: string;
  pseudo: string;
  yes: number;
  says: number | null;
}
const SELECT = "SELECT p.*, u.pseudo FROM polls p JOIN users u ON u.id = p.from_id";
const sidesOf = async (env: Env, ids: readonly string[]): Promise<SideRow[]> =>
  (await env.DB.prepare("SELECT s.*, u.pseudo FROM sides s JOIN users u ON u.id = s.user_id WHERE s.poll_id IN (SELECT value FROM json_each(?)) ORDER BY s.joined_at, s.user_id").bind(JSON.stringify(ids)).all<SideRow>()).results;

const yesNo = (n: number | null): boolean | null => (n === null ? null : n === 1);
const say = (to: string, title: string, body: string, id: string): Notice => ({ to, title, body, open: "defis", tag: id });

/** Ce que chaque perdant doit : sa mise, partagée entre les gagnants en euros entiers. Une pizza, elle, ne se coupe pas. */
export function shareOut(losers: readonly string[], winners: readonly string[], euros: number | null): { from: string; to: string; euros: number | null }[] {
  if (!winners.length) return [];
  if (euros === null) return losers.map((from, i) => ({ from, to: winners[i % winners.length]!, euros }));
  const pot = losers.length * euros;
  const due = winners.map((_, i) => Math.floor(pot / winners.length) + (i < pot % winners.length ? 1 : 0));
  const out: { from: string; to: string; euros: number }[] = [];
  let w = 0;
  for (const from of losers) {
    let left = euros;
    while (left > 0) {
      while (!due[w]) w++;
      const part = Math.min(left, due[w]!);
      out.push({ from, to: winners[w]!, euros: part });
      left -= part;
      due[w]! -= part;
    }
  }
  return out;
}

/** Clôt la question une seule fois, et écrit ce que chacun doit. */
async function close(env: Env, p: PollRow, sides: readonly SideRow[], answer: boolean | null, now: number): Promise<Notice[]> {
  const winners = sides.filter((s) => yesNo(s.yes) === answer).map((s) => s.user_id);
  const losers = sides.filter((s) => !winners.includes(s.user_id)).map((s) => s.user_id);
  const fair = answer !== null && winners.length > 0 && losers.length > 0;
  const debts = fair ? shareOut(losers, winners, p.euros) : [];
  const done = await env.DB.batch([
    ...debts.map((d) =>
      env.DB.prepare("INSERT INTO debts (id, from_id, to_id, text, euros, thing, state, created_at) SELECT ?1, ?2, ?3, text, ?4, thing, 'open', ?5 FROM polls WHERE id = ?6 AND state = 'on'").bind(crypto.randomUUID(), d.from, d.to, d.euros, now, p.id),
    ),
    env.DB.prepare("UPDATE polls SET state = ?, answer = ? WHERE id = ? AND state = 'on'").bind(fair ? "done" : "off", fair ? Number(answer) : null, p.id),
  ]);
  if (!done.at(-1)!.meta.changes || !fair) return [];
  const name = (id: string): string => sides.find((s) => s.user_id === id)!.pseudo;
  const total = (id: string, key: "from" | "to"): string => {
    const mine = debts.filter((d) => d[key] === id);
    return mine.map((d) => `${stakeText(stakeOf({ euros: d.euros, thing: p.thing }))} ${key === "from" ? "à" : "de"} ${name(d[key === "from" ? "to" : "from"])}`).join(", ");
  };
  const word = answer ? "C'est oui." : "C'est non.";
  return [
    ...winners.map((id) => say(id, "Gagné !", `« ${p.text} » ${word}${total(id, "to") && ` Tu reçois ${total(id, "to")}.`}`, p.id)),
    ...losers.map((id) => say(id, "Perdu", `« ${p.text} » ${word} Tu dois ${total(id, "from")}.`, p.id)),
  ];
}

/** Ce que disent les joueurs, une fois sûr : plus de la moitié d'accord, ou le plus grand nombre quand le temps est passé. */
function verdict(sides: readonly SideRow[], late: boolean): boolean | null {
  const yes = sides.filter((s) => s.says === 1).length;
  const no = sides.filter((s) => s.says === 0).length;
  if (yes === no) return null;
  return late || Math.max(yes, no) * 2 > sides.length ? yes > no : null;
}

export async function settlePolls(env: Env, now = Date.now()): Promise<Notice[]> {
  const { results } = await env.DB.prepare(`${SELECT} WHERE p.state = 'on' AND p.ends_on < ? LIMIT 20`).bind(parisDay(now)).all<PollRow>();
  if (!results.length) return [];
  const sides = await sidesOf(env, results.map((p) => p.id));
  const late = parisDay(now - SAY * DAY);
  const out: Notice[] = [];
  for (const p of results) {
    const mine = sides.filter((s) => s.poll_id === p.id);
    /* Personne en face : il n'y a pas de pari. Sinon, chacun a une semaine pour dire ce qui s'est passé */
    if (new Set(mine.map((s) => s.yes)).size < 2) out.push(...(await close(env, p, mine, null, now)));
    else if (p.ends_on <= late) out.push(...(await close(env, p, mine, verdict(mine, true), now)));
  }
  return out;
}

/** Le soir de la date prévue, puis trois jours plus tard. */
export async function askPolls(env: Env, now = Date.now()): Promise<Notice[]> {
  const { results } = await env.DB.prepare(
    `SELECT s.user_id, p.id, p.text FROM polls p JOIN sides s ON s.poll_id = p.id WHERE p.state = 'on' AND s.says IS NULL AND (SELECT COUNT(DISTINCT yes) FROM sides WHERE poll_id = p.id) = 2
       AND ((p.nudges = 0 AND p.ends_on <= ?1) OR (p.nudges = 1 AND p.ends_on <= ?2)) LIMIT 100`,
  )
    .bind(parisDay(now), parisDay(now - 3 * DAY))
    .all<{ user_id: string; id: string; text: string }>();
  const ids = [...new Set(results.map((r) => r.id))];
  if (ids.length) await env.DB.batch(ids.map((id) => env.DB.prepare("UPDATE polls SET nudges = nudges + 1 WHERE id = ?").bind(id)));
  return results.map((r) => say(r.user_id, "Alors, oui ou non ?", `« ${r.text} »`, r.id));
}

/** Les questions de mes groupes : celles en cours, et celles que j'ai jouées. */
export async function pollsOf(env: Env, user: string): Promise<Poll[]> {
  const { results } = await env.DB.prepare(
    `${SELECT} WHERE p.group_id IN (SELECT group_id FROM members WHERE user_id = ?1) AND (p.state = 'on' OR p.id IN (SELECT poll_id FROM sides WHERE user_id = ?1)) ORDER BY p.created_at DESC LIMIT 30`,
  )
    .bind(user)
    .all<PollRow>();
  const sides = results.length ? await sidesOf(env, results.map((p) => p.id)) : [];
  return results.map((p) => ({
    id: p.id, group: p.group_id, from: { id: p.from_id, pseudo: p.pseudo }, text: p.text, stake: stakeOf(p), endsOn: p.ends_on, state: p.state, answer: yesNo(p.answer),
    sides: sides.filter((s) => s.poll_id === p.id).map((s) => ({ id: s.user_id, pseudo: s.pseudo, yes: s.yes === 1, says: yesNo(s.says) })), createdAt: p.created_at,
  }));
}

async function read(c: Ctx): Promise<PollRow> {
  const row = await c.env.DB.prepare(`${SELECT} WHERE p.id = ?`).bind(c.req.param("id") ?? "").first<PollRow>();
  if (!row) throw new UserError(404, "Ce pari n'existe plus");
  await requireMember(c, row.group_id);
  return row;
}
const late = (): UserError => new UserError(409, "Ce pari a changé entre-temps. Rouvre-le.");

/** Prend parti. Le plafond entre deux amis vaut aussi face à chacun de ceux d'en face. */
async function join(c: Ctx, p: { id: string; euros: number | null }, yes: boolean, now: number): Promise<void> {
  const { id } = c.get("user");
  const done = await c.env.DB.prepare(
    `INSERT INTO sides (poll_id, user_id, yes, joined_at) SELECT ?1, ?2, ?3, ?4
     WHERE NOT EXISTS (SELECT 1 FROM sides s WHERE s.poll_id = ?1 AND s.yes <> ?3 AND ?5 + ${between("?2", "s.user_id")} > ${MAX_BETWEEN})
     ON CONFLICT DO NOTHING`,
  )
    .bind(p.id, id, Number(yes), now, p.euros)
    .run();
  if (done.meta.changes) return;
  const mine = await c.env.DB.prepare("SELECT 1 FROM sides WHERE poll_id = ? AND user_id = ?").bind(p.id, id).first();
  throw mine ? new UserError(409, "Ton camp est déjà choisi") : tooMuch("Avec quelqu'un d'en face, vous avez");
}

export const polls = new Hono<AppEnv>();
polls.use(requireSession);

polls.post("/", async (c) => {
  const { group, text, stake, endsOn, yes } = await readBody(c, pollSchema);
  const user = c.get("user");
  const now = Date.now();
  await countAttempt(c, `poll:${user.id}`, 10, HOUR);
  await requireMember(c, group);
  checkDay(endsOn, now);
  const id = crypto.randomUUID();
  const [euros, thing] = columns(stake);
  await c.env.DB.prepare("INSERT INTO polls (id, group_id, from_id, text, euros, thing, ends_on, state, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'on', ?)").bind(id, group, user.id, text, euros, thing, endsOn, now).run();
  await join(c, { id, euros }, yes, now);
  const { results } = await c.env.DB.prepare("SELECT user_id FROM members WHERE group_id = ? AND user_id <> ?").bind(group, user.id).all<{ user_id: string }>();
  await after(c, notify(c.env, results.map((m) => say(m.user_id, `${user.pseudo} parie avec tout le groupe`, `« ${text} » Oui ou non ? Mise : ${stakeText(stake)}`, id))));
  return c.json({ id }, 201);
});

/** Oui ou non : on choisit une fois, tant que personne n'a dit ce qui s'est passé. */
polls.post("/:id/side", async (c) => {
  const { yes } = await readBody(c, sideSchema);
  const row = await read(c);
  const now = Date.now();
  const said = await c.env.DB.prepare("SELECT 1 FROM sides WHERE poll_id = ? AND says IS NOT NULL").bind(row.id).first();
  if (row.state !== "on" || said || row.ends_on < parisDay(now)) throw late();
  await join(c, row, yes, now);
  return c.body(null, 204);
});

/** Ce qui s'est passé, d'après l'un des joueurs. */
polls.post("/:id/result", async (c) => {
  const { yes } = await readBody(c, sideSchema);
  const row = await read(c);
  const sides = await sidesOf(c.env, [row.id]);
  const mine = sides.find((s) => s.user_id === c.get("user").id);
  if (!mine) throw new UserError(403, "Seuls ceux qui ont parié le disent");
  if (row.state !== "on" || new Set(sides.map((s) => s.yes)).size < 2) throw late();
  await c.env.DB.prepare("UPDATE sides SET says = ? WHERE poll_id = ? AND user_id = ?").bind(Number(yes), row.id, mine.user_id).run();
  const now = await sidesOf(c.env, [row.id]);
  const answer = verdict(now, false);
  if (answer !== null) await after(c, notify(c.env, await close(c.env, row, now, answer, Date.now())));
  return c.body(null, 204);
});

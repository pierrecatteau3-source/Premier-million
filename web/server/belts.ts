import type { D1PreparedStatement } from "@cloudflare/workers-types";
import { Hono } from "hono";
import { BELT_DAYS, hatSchema, photoSchema, type Belt, type Hat } from "@shared/bets";
import { readBody, UserError, type AppEnv, type Ctx } from "./env";
import { countAttempt, DAY, HOUR } from "./security";
import { requireSession } from "./session";
import { LIVE } from "./stakes";

type Env = AppEnv["Bindings"];
/** Les groupes que partagent les deux joueurs, ?1 et ?2. */
const SHARED = "SELECT a.group_id FROM members a JOIN members b ON b.group_id = a.group_id WHERE a.user_id = ?1 AND b.user_id = ?2";
/** Le pari ?3 vient bien d'avancer, avec la marque ?4. */
const MOVED = "EXISTS (SELECT 1 FROM bets WHERE id = ?3 AND stamp = ?4)";
/** Un nouveau champion repart de zéro : ni défense, ni chapeau, ni photo de l'ancien. */
const FRESH = "defenses = 0, refused = 0, victim_id = NULL, hat = NULL, photo = NULL, photo_at = NULL";

/** ?1 a battu ?2. Libre ou portée par le perdant, la ceinture est à lui ; portée par lui, elle est défendue. */
export const afterWin = (env: Env, winner: string, loser: string, bet: string, stamp: string, now: number): D1PreparedStatement[] => [
  env.DB.prepare(
    `UPDATE bets SET crown = CASE WHEN EXISTS (SELECT 1 FROM belts WHERE holder_id = ?2 AND group_id IN (${SHARED})) THEN 'taken'
       WHEN EXISTS (SELECT 1 FROM (${SHARED}) s WHERE s.group_id NOT IN (SELECT group_id FROM belts)) THEN 'first' END
     WHERE id = ?3 AND stamp = ?4`,
  ).bind(winner, loser, bet, stamp),
  env.DB.prepare(`UPDATE belts SET defenses = defenses + 1, refused = 0, defended_at = ?5 WHERE holder_id = ?1 AND group_id IN (${SHARED}) AND ${MOVED}`).bind(winner, loser, bet, stamp, now),
  env.DB.prepare(`UPDATE belts SET holder_id = ?1, since = ?5, defended_at = ?5, ${FRESH} WHERE holder_id = ?2 AND group_id IN (${SHARED}) AND ${MOVED}`).bind(winner, loser, bet, stamp, now),
  env.DB.prepare(`INSERT OR IGNORE INTO belts (group_id, holder_id, since, defended_at) SELECT s.group_id, ?1, ?5, ?5 FROM (${SHARED}) s WHERE ${MOVED}`).bind(winner, loser, bet, stamp, now),
];

/** ?2 s'est dérobé devant ?1. S'il est champion, c'est une fois ; à la deuxième de suite, la ceinture change de mains. */
export const afterDodge = (env: Env, from: string, to: string, bet: string, stamp: string, now: number): D1PreparedStatement[] => [
  env.DB.prepare(`UPDATE bets SET crown = 'dodged' WHERE id = ?3 AND stamp = ?4 AND EXISTS (SELECT 1 FROM belts WHERE holder_id = ?2 AND refused > 0 AND group_id IN (${SHARED}))`).bind(from, to, bet, stamp),
  env.DB.prepare(`UPDATE belts SET holder_id = ?1, since = ?5, defended_at = ?5, ${FRESH} WHERE holder_id = ?2 AND refused > 0 AND group_id IN (${SHARED}) AND ${MOVED}`).bind(from, to, bet, stamp, now),
  env.DB.prepare(`UPDATE belts SET refused = 1 WHERE holder_id = ?2 AND group_id IN (${SHARED}) AND ${MOVED}`).bind(from, to, bet, stamp),
];

/** Un défi accepté efface le refus d'avant. */
export const afterYes = (env: Env, from: string, to: string, bet: string, stamp: string): D1PreparedStatement[] => [
  env.DB.prepare(`UPDATE belts SET refused = 0 WHERE holder_id = ?2 AND group_id IN (${SHARED}) AND ${MOVED}`).bind(from, to, bet, stamp),
];

/** Une ceinture jamais défendue redevient libre, sauf si un combat est en cours. Celle d'un membre parti aussi. */
export async function freeBelts(env: Env, now: number): Promise<void> {
  await env.DB.prepare(
    `DELETE FROM belts WHERE (defended_at <= ? AND NOT EXISTS (SELECT 1 FROM bets WHERE state IN ${LIVE} AND (from_id = belts.holder_id OR to_id = belts.holder_id)))
       OR NOT EXISTS (SELECT 1 FROM members m WHERE m.group_id = belts.group_id AND m.user_id = belts.holder_id)`,
  )
    .bind(now - BELT_DAYS * DAY)
    .run();
}

/** Qui part rend sa ceinture, et pose son chapeau. */
export const leaveBelts = (env: Env, user: string, group: string | null = null): D1PreparedStatement[] => [
  env.DB.prepare("DELETE FROM belts WHERE holder_id = ?1 AND (?2 IS NULL OR group_id = ?2)").bind(user, group),
  env.DB.prepare("UPDATE belts SET victim_id = NULL, hat = NULL WHERE victim_id = ?1 AND (?2 IS NULL OR group_id = ?2)").bind(user, group),
];

/** La voix du champion, quand le vote est à égalité. */
export async function lastWord(env: Env, from: string, to: string, bet: string): Promise<string | null> {
  const { results } = await env.DB.prepare(`SELECT DISTINCT for_id FROM votes WHERE bet_id = ?3 AND user_id IN (SELECT holder_id FROM belts WHERE group_id IN (${SHARED}))`).bind(from, to, bet).all<{ for_id: string }>();
  return results.length === 1 ? results[0]!.for_id : null;
}

export async function beltsOf(env: Env, user: string): Promise<Belt[]> {
  const { results } = await env.DB.prepare(
    `SELECT b.group_id, b.holder_id, u.pseudo, b.since, b.defenses, b.refused, b.victim_id, b.hat, b.photo_at
     FROM belts b JOIN members m ON m.group_id = b.group_id AND m.user_id = ? JOIN users u ON u.id = b.holder_id`,
  )
    .bind(user)
    .all<{ group_id: string; holder_id: string; pseudo: string; since: number; defenses: number; refused: number; victim_id: string | null; hat: Hat | null; photo_at: number | null }>();
  return results.map((r) => ({ group: r.group_id, holder: { id: r.holder_id, pseudo: r.pseudo }, since: r.since, defenses: r.defenses, refused: r.refused, victim: r.victim_id, hat: r.hat, photo: r.photo_at }));
}

export const belts = new Hono<AppEnv>();
belts.use(requireSession);

const notYours = (): UserError => new UserError(403, "Seul le champion peut faire ça");

/** Le chapeau de la honte : le champion choisit qui le porte, tant qu'il garde la ceinture. */
belts.put("/:id/hat", async (c) => {
  const { victim, hat } = await readBody(c, hatSchema);
  const done = await c.env.DB.prepare(
    `UPDATE belts SET victim_id = ?3, hat = CASE WHEN ?3 IS NULL THEN NULL ELSE ?4 END
     WHERE group_id = ?1 AND holder_id = ?2 AND (?3 IS NULL OR (?3 <> ?2 AND EXISTS (SELECT 1 FROM members WHERE group_id = ?1 AND user_id = ?3)))`,
  )
    .bind(c.req.param("id"), c.get("user").id, victim, hat)
    .run();
  if (!done.meta.changes) throw notYours();
  return c.body(null, 204);
});

/** La photo du champion. Elle vit avec sa ceinture : dès que celle-ci change de mains, elle est effacée. */
belts.put("/:id/photo", async (c) => {
  const { photo } = await readBody(c, photoSchema);
  const { id } = c.get("user");
  await countAttempt(c, `photo:${id}`, 20, HOUR);
  const done = await c.env.DB.prepare("UPDATE belts SET photo = ?3, photo_at = ?4 WHERE group_id = ?1 AND holder_id = ?2").bind(c.req.param("id"), id, photo, photo && Date.now()).run();
  if (!done.meta.changes) throw notYours();
  return c.body(null, 204);
});

belts.get("/:id/photo", async (c: Ctx) => {
  const row = await c.env.DB.prepare("SELECT b.photo FROM belts b JOIN members m ON m.group_id = b.group_id AND m.user_id = ? WHERE b.group_id = ?").bind(c.get("user").id, c.req.param("id") ?? "").first<{ photo: string | null }>();
  if (!row?.photo) throw new UserError(404, "Pas de photo");
  return c.body(Uint8Array.from(atob(row.photo), (x) => x.charCodeAt(0)), 200, { "Content-Type": "image/jpeg" });
});

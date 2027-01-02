import { Hono } from "hono";
import { groupNameSchema, joinSchema, type Group } from "@shared/api";
import { cleanCode } from "@shared/codes";
import { readProgress, type ProgressRow } from "./account";
import { leaveBelts } from "./belts";
import { readBody, UserError, type AppEnv, type Ctx } from "./env";
import { callerIp, countAttempt, MINUTE, randomCode } from "./security";
import { requireSession } from "./session";

const MAX_MEMBERS = 50;
const MAX_GROUPS = 20;
const CODE_LENGTH = 8;

export const findGroupByCode = (c: Ctx, code: string): Promise<{ id: string } | null> => c.env.DB.prepare("SELECT id FROM groups WHERE code = ?").bind(cleanCode(code)).first<{ id: string }>();

export async function addMember(c: Ctx, groupId: string, userId: string): Promise<void> {
  const done = await c.env.DB.prepare(
    `INSERT INTO members (group_id, user_id, joined_at)
     SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM members WHERE group_id = ?1) < ${MAX_MEMBERS} AND (SELECT COUNT(*) FROM members WHERE user_id = ?2) < ${MAX_GROUPS}
     ON CONFLICT DO NOTHING`,
  )
    .bind(groupId, userId, Date.now())
    .run();
  if (done.meta.changes) return;
  const already = await c.env.DB.prepare("SELECT 1 FROM members WHERE group_id = ? AND user_id = ?").bind(groupId, userId).first();
  throw new UserError(409, already ? "Tu fais déjà partie de ce groupe" : `Un groupe compte ${MAX_MEMBERS} membres au plus, et chacun peut en rejoindre ${MAX_GROUPS}`);
}

/** Avant de partir : le groupe revient au plus ancien membre qui reste, ou disparaît s'il n'y a plus personne. */
export async function handOver(c: Ctx, userId: string, groupId?: string): Promise<void> {
  const only = groupId ? "AND id = ?2" : "";
  const bind = groupId ? [userId, groupId] : [userId];
  await c.env.DB.batch([
    ...leaveBelts(c.env, userId, groupId),
    c.env.DB.prepare(
      `UPDATE groups SET owner_id = (SELECT user_id FROM members WHERE group_id = groups.id AND user_id <> ?1 ORDER BY joined_at, user_id LIMIT 1)
       WHERE owner_id = ?1 ${only} AND EXISTS (SELECT 1 FROM members WHERE group_id = groups.id AND user_id <> ?1)`,
    ).bind(...bind),
    c.env.DB.prepare(`DELETE FROM members WHERE group_id IN (SELECT id FROM groups WHERE owner_id = ?1 ${only})`).bind(...bind),
    c.env.DB.prepare(`DELETE FROM groups WHERE owner_id = ?1 ${only}`).bind(...bind),
  ]);
}

async function requireOwner(c: Ctx): Promise<string> {
  const id = c.req.param("id") ?? "";
  const row = await c.env.DB.prepare("SELECT 1 FROM groups WHERE id = ? AND owner_id = ?").bind(id, c.get("user").id).first();
  if (!row) throw new UserError(403, "Seul le créateur du groupe peut faire ça");
  return id;
}

export const groups = new Hono<AppEnv>();
groups.use(requireSession);

groups.get("/", async (c) => {
  const { id } = c.get("user");
  const { results } = await c.env.DB.prepare(
    `SELECT g.id AS group_id, g.name, g.code, g.owner_id, u.id, u.pseudo, m.joined_at, u.level, u.points, u.achievements, u.look
     FROM groups g JOIN members m ON m.group_id = g.id JOIN users u ON u.id = m.user_id
     WHERE g.id IN (SELECT group_id FROM members WHERE user_id = ?) ORDER BY g.created_at, g.id, m.joined_at, u.id`,
  )
    .bind(id)
    .all<{ group_id: string; name: string; code: string; owner_id: string; id: string; pseudo: string; joined_at: number } & ProgressRow>();
  const out = new Map<string, Group>();
  for (const r of results) {
    const group = out.get(r.group_id) ?? { id: r.group_id, name: r.name, code: r.code, isOwner: r.owner_id === id, members: [] };
    group.members.push({ id: r.id, pseudo: r.pseudo, isOwner: r.owner_id === r.id, joinedAt: r.joined_at, progress: readProgress(r) });
    out.set(r.group_id, group);
  }
  return c.json([...out.values()]);
});

groups.post("/", async (c) => {
  const { name } = await readBody(c, groupNameSchema);
  const user = c.get("user");
  const id = crypto.randomUUID();
  const count = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM members WHERE user_id = ?").bind(user.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MAX_GROUPS) throw new UserError(409, `Tu fais déjà partie de ${MAX_GROUPS} groupes`);
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO groups (id, name, code, owner_id, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, name, randomCode(CODE_LENGTH), user.id, now),
    c.env.DB.prepare("INSERT INTO members (group_id, user_id, joined_at) VALUES (?, ?, ?)").bind(id, user.id, now),
  ]);
  return c.json({ id }, 201);
});

groups.post("/join", async (c) => {
  const { code } = await readBody(c, joinSchema);
  await countAttempt(c, `join:${c.get("user").id}`, 20, 15 * MINUTE);
  await countAttempt(c, `join-ip:${callerIp(c)}`, 60, 15 * MINUTE);
  const group = await findGroupByCode(c, code);
  if (!group) throw new UserError(404, "Aucun groupe n'a ce code");
  await addMember(c, group.id, c.get("user").id);
  return c.json({ id: group.id });
});

groups.post("/:id/leave", async (c) => {
  const id = c.req.param("id");
  const user = c.get("user");
  await handOver(c, user.id, id);
  await c.env.DB.prepare("DELETE FROM members WHERE group_id = ? AND user_id = ?").bind(id, user.id).run();
  return c.body(null, 204);
});

/** Un nouveau code : l'ancien ne marche plus, les membres restent. */
groups.post("/:id/code", async (c) => {
  const id = await requireOwner(c);
  const code = randomCode(CODE_LENGTH);
  await c.env.DB.prepare("UPDATE groups SET code = ? WHERE id = ?").bind(code, id).run();
  return c.json({ code });
});

groups.delete("/:id/members/:userId", async (c) => {
  const id = await requireOwner(c);
  const userId = c.req.param("userId");
  if (userId === c.get("user").id) throw new UserError(400, "Pour partir toi-même, quitte le groupe");
  await c.env.DB.batch([...leaveBelts(c.env, userId, id), c.env.DB.prepare("DELETE FROM members WHERE group_id = ? AND user_id = ?").bind(id, userId)]);
  return c.body(null, 204);
});

groups.delete("/:id", async (c) => {
  const id = await requireOwner(c);
  await c.env.DB.batch(["DELETE FROM belts WHERE group_id = ?", "DELETE FROM sides WHERE poll_id IN (SELECT id FROM polls WHERE group_id = ?)", "DELETE FROM polls WHERE group_id = ?", "DELETE FROM members WHERE group_id = ?", "DELETE FROM groups WHERE id = ?"].map((sql) => c.env.DB.prepare(sql).bind(id)));
  return c.body(null, 204);
});

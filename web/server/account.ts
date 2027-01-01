import { Hono } from "hono";
import { adminResetSchema, deleteAccountSchema, loginSchema, passwordSchema, progressSchema, resetSchema, signupSchema, type AdminUser, type Me, type PublicLook, type PublicProgress } from "@shared/api";
import { cleanCode } from "@shared/codes";
import { readBody, UserError, type AppEnv, type Ctx } from "./env";
import { addMember, findGroupByCode, handOver } from "./groups";
import { callerIp, clearAttempts, countAttempt, DAY, hashKey, MINUTE, randomCode, randomToken, sameText, sha256 } from "./security";
import { closeSession, forgetCookie, openSession, requireAdmin, requireSession } from "./session";

export const pseudoKey = (pseudo: string): string => pseudo.normalize("NFKC").toLowerCase();

const QUARTER = 15 * MINUTE;

export interface ProgressRow {
  level: number | null;
  points: number | null;
  achievements: string | null;
  look: string | null;
}
export const readProgress = (row: ProgressRow): PublicProgress | null =>
  row.level === null || row.points === null
    ? null
    : { level: row.level, points: row.points, achievements: JSON.parse(row.achievements ?? "[]") as PublicProgress["achievements"], ...(row.look && { look: JSON.parse(row.look) as PublicLook }) };

async function me(c: Ctx, id: string): Promise<Me> {
  const row = await c.env.DB.prepare("SELECT id, pseudo, is_admin, created_at, level, points, achievements, look FROM users WHERE id = ?")
    .bind(id)
    .first<{ id: string; pseudo: string; is_admin: number; created_at: number } & ProgressRow>();
  if (!row) throw new UserError(401, "Connecte-toi d'abord");
  return { id: row.id, pseudo: row.pseudo, isAdmin: row.is_admin === 1, createdAt: row.created_at, progress: readProgress(row) };
}

/** Vérifie le mot de passe d'un compte déjà connecté. */
async function checkOwnKey(c: Ctx, key: string): Promise<void> {
  const { id } = c.get("user");
  await countAttempt(c, `key:${id}`, 10, QUARTER);
  const row = await c.env.DB.prepare("SELECT salt, password_hash FROM users WHERE id = ?").bind(id).first<{ salt: string; password_hash: string }>();
  if (!row || !(await sameText(await hashKey(key, row.salt), row.password_hash))) throw new UserError(403, "Mot de passe incorrect");
  await clearAttempts(c, `key:${id}`);
}

export const account = new Hono<AppEnv>();

account.post("/account", async (c) => {
  const { pseudo, key, code } = await readBody(c, signupSchema);
  await countAttempt(c, `signup:${callerIp(c)}`, 20, QUARTER);
  /* Le code d'abord : sans lui, on n'apprend même pas si un pseudo existe */
  const group = await findGroupByCode(c, code);
  const master = c.env.SIGNUP_CODE;
  if (!group && !(master && (await sameText(cleanCode(master), cleanCode(code))))) throw new UserError(403, "Ce code d'invitation n'existe pas");
  const id = crypto.randomUUID();
  const salt = randomToken(16);
  const created = await c.env.DB.prepare(
    `INSERT INTO users (id, pseudo, pseudo_key, salt, password_hash, is_admin, created_at)
     SELECT ?1, ?2, ?3, ?4, ?5, NOT EXISTS (SELECT 1 FROM users), ?6
     ON CONFLICT(pseudo_key) DO NOTHING`,
  )
    .bind(id, pseudo.normalize("NFC"), pseudoKey(pseudo), salt, await hashKey(key, salt), Date.now())
    .run();
  if (!created.meta.changes) throw new UserError(409, "Ce pseudo est déjà pris");
  /* Groupe complet : le compte est créé quand même */
  if (group) await addMember(c, group.id, id).catch((e: unknown) => { if (!(e instanceof UserError)) throw e; });
  await openSession(c, id);
  return c.json(await me(c, id), 201);
});

account.post("/session", async (c) => {
  const { pseudo, key } = await readBody(c, loginSchema);
  const name = `login:${pseudoKey(pseudo)}`;
  await countAttempt(c, `login-ip:${callerIp(c)}`, 60, QUARTER);
  await countAttempt(c, name, 10, QUARTER);
  const row = await c.env.DB.prepare("SELECT id, salt, password_hash FROM users WHERE pseudo_key = ?").bind(pseudoKey(pseudo)).first<{ id: string; salt: string; password_hash: string }>();
  const hash = await hashKey(key, row?.salt ?? "aucun");
  if (!row || !(await sameText(hash, row.password_hash))) throw new UserError(401, "Pseudo ou mot de passe incorrect");
  await clearAttempts(c, name);
  await openSession(c, row.id);
  return c.json(await me(c, row.id));
});

account.delete("/session", async (c) => {
  await closeSession(c);
  return c.body(null, 204);
});

/** Mot de passe oublié : un code à usage unique, donné par l'administrateur. */
account.post("/reset", async (c) => {
  const { pseudo, key, code } = await readBody(c, resetSchema);
  await countAttempt(c, `reset-ip:${callerIp(c)}`, 20, QUARTER);
  await countAttempt(c, `reset:${pseudoKey(pseudo)}`, 10, QUARTER);
  const row = await c.env.DB.prepare(
    `DELETE FROM resets WHERE code_hash = ? AND expires_at > ? AND user_id = (SELECT id FROM users WHERE pseudo_key = ?) RETURNING user_id`,
  )
    .bind(await sha256(cleanCode(code)), Date.now(), pseudoKey(pseudo))
    .first<{ user_id: string }>();
  if (!row) throw new UserError(403, "Ce code n'est pas valable pour ce pseudo");
  await setKey(c, row.user_id, key);
  await openSession(c, row.user_id);
  return c.json(await me(c, row.user_id));
});

/** Changer de mot de passe ferme toutes les autres sessions. */
async function setKey(c: Ctx, userId: string, key: string): Promise<void> {
  const salt = randomToken(16);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET salt = ?, password_hash = ? WHERE id = ?").bind(salt, await hashKey(key, salt), userId),
    c.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId),
  ]);
}

account.get("/me", requireSession, async (c) => c.json(await me(c, c.get("user").id)));

account.post("/account/password", requireSession, async (c) => {
  const { key, newKey } = await readBody(c, passwordSchema);
  await checkOwnKey(c, key);
  await setKey(c, c.get("user").id, newKey);
  await openSession(c, c.get("user").id);
  return c.body(null, 204);
});

account.post("/account/delete", requireSession, async (c) => {
  const { key } = await readBody(c, deleteAccountSchema);
  await checkOwnKey(c, key);
  const { id } = c.get("user");
  await handOver(c, id);
  /* Effacé à la main, sans compter sur les cascades */
  await c.env.DB.batch(
    ["DELETE FROM members WHERE user_id = ?", "DELETE FROM sessions WHERE user_id = ?", "DELETE FROM resets WHERE user_id = ?", "DELETE FROM users WHERE id = ?"].map((sql) => c.env.DB.prepare(sql).bind(id)),
  );
  forgetCookie(c);
  return c.body(null, 204);
});

account.put("/progress", requireSession, async (c) => {
  const p = await readBody(c, progressSchema);
  /* Une appli pas encore à jour n'envoie pas le personnage : on garde celui qu'on connaît */
  await c.env.DB.prepare("UPDATE users SET level = ?, points = ?, achievements = ?, look = COALESCE(?, look), progress_at = ? WHERE id = ?")
    .bind(p.level, p.points, JSON.stringify([...new Set(p.achievements)]), p.look ? JSON.stringify(p.look) : null, Date.now(), c.get("user").id)
    .run();
  return c.body(null, 204);
});

account.get("/admin/users", requireSession, requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare("SELECT id, pseudo, created_at AS createdAt FROM users ORDER BY pseudo_key").all<AdminUser>();
  return c.json(results);
});

account.post("/admin/reset", requireSession, requireAdmin, async (c) => {
  const { userId } = await readBody(c, adminResetSchema);
  const code = randomCode(12);
  const done = await c.env.DB.prepare(
    `INSERT INTO resets (user_id, code_hash, expires_at) SELECT id, ?2, ?3 FROM users WHERE id = ?1
     ON CONFLICT(user_id) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at`,
  )
    .bind(userId, await sha256(code), Date.now() + DAY)
    .run();
  if (!done.meta.changes) throw new UserError(404, "Ce compte n'existe plus");
  return c.json({ code });
});

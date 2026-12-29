import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { UserError, type Ctx, type Middleware } from "./env";
import { DAY, randomToken, sha256 } from "./security";

const DURATION = 180 * DAY;

const isSecure = (c: Ctx): boolean => new URL(c.req.url).protocol === "https:";
const cookieName = (c: Ctx): string => (isSecure(c) ? "__Host-session" : "session");
const writeCookie = (c: Ctx, token: string): void =>
  setCookie(c, cookieName(c), token, { path: "/", httpOnly: true, secure: isSecure(c), sameSite: "Strict", maxAge: DURATION / 1000 });

export async function openSession(c: Ctx, userId: string): Promise<void> {
  const token = randomToken();
  await c.env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(await sha256(token), userId, Date.now() + DURATION).run();
  writeCookie(c, token);
}

export async function closeSession(c: Ctx): Promise<void> {
  const token = getCookie(c, cookieName(c));
  if (token) await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  forgetCookie(c);
}

export const forgetCookie = (c: Ctx): void => {
  deleteCookie(c, cookieName(c), { path: "/", secure: isSecure(c) });
};

/** Toute route protégée passe par ici. La session se prolonge toute seule tant qu'on revient. */
export const requireSession: Middleware = async (c, next) => {
  const token = getCookie(c, cookieName(c));
  if (!token) throw new UserError(401, "Connecte-toi d'abord");
  const hash = await sha256(token);
  const now = Date.now();
  const row = await c.env.DB.prepare(
    `SELECT u.id, u.pseudo, u.is_admin, u.created_at, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`,
  )
    .bind(hash, now)
    .first<{ id: string; pseudo: string; is_admin: number; created_at: number; expires_at: number }>();
  if (!row) {
    forgetCookie(c);
    throw new UserError(401, "Ta session est finie. Reconnecte-toi.");
  }
  if (row.expires_at - now < DURATION / 2) {
    await c.env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ?").bind(now + DURATION, hash).run();
    writeCookie(c, token);
  }
  c.set("user", { id: row.id, pseudo: row.pseudo, isAdmin: row.is_admin === 1, createdAt: row.created_at });
  await next();
};

export const requireAdmin: Middleware = async (c, next) => {
  if (!c.get("user").isAdmin) throw new UserError(403, "Réservé à l'administrateur");
  await next();
};

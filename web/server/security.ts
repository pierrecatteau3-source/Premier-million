import { CODE_ALPHABET } from "@shared/codes";
import { UserError, type Ctx } from "./env";

const encoder = new TextEncoder();
const hex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export const randomToken = (bytes = 32): string => hex(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha256 = async (text: string): Promise<string> => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text))));

/** La clé reçue sort déjà de 600 000 tours de PBKDF2 sur l'appareil : un sel et un SHA-256 suffisent ici. */
export const hashKey = (key: string, salt: string): Promise<string> => sha256(`${salt}:${key}`);

export async function sameText(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

/** Un code sans biais : on rejette les octets qui favoriseraient certaines lettres. */
export function randomCode(length: number): string {
  const limit = 256 - (256 % CODE_ALPHABET.length);
  let out = "";
  while (out.length < length) for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) if (b < limit && out.length < length) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return out;
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Compte un essai et refuse au-delà de la limite. `clearAttempts` remet à zéro après une réussite. */
export async function countAttempt(c: Ctx, name: string, limit: number, windowMs: number): Promise<void> {
  const now = Date.now();
  const row = await c.env.DB.prepare(
    `INSERT INTO attempts (key, count, expires_at) VALUES (?1, 1, ?2)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN expires_at <= ?3 THEN 1 ELSE count + 1 END,
       expires_at = CASE WHEN expires_at <= ?3 THEN ?2 ELSE expires_at END
     RETURNING count`,
  )
    .bind(await sha256(name), now + windowMs, now)
    .first<{ count: number }>();
  if ((row?.count ?? 0) > limit) throw new UserError(429, "Trop d'essais. Attends un quart d'heure, puis réessaie.");
}

export const clearAttempts = async (c: Ctx, name: string): Promise<void> => {
  await c.env.DB.prepare("DELETE FROM attempts WHERE key = ?").bind(await sha256(name)).run();
};

export const callerIp = (c: Ctx): string => c.req.header("cf-connecting-ip") ?? "local";

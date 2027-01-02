import { Hono } from "hono";
import { deviceSchema, forgetDeviceSchema, reminderSchema, type Opening } from "@shared/bets";
import { readBody, type AppEnv, type Ctx } from "./env";
import { HOUR } from "./security";
import { requireSession } from "./session";

/* Les notifications : chaque message est chiffré pour l'appareil qui le reçoit (RFC 8291) et signé par notre clé (RFC 8292). */
type Bytes = Uint8Array<ArrayBuffer>;
const MAX_DEVICES = 5;
const KEEP = 2 * 24 * 3600;
const CURVE = { name: "ECDH", namedCurve: "P-256" } as const;
const SIGN = { name: "ECDSA", namedCurve: "P-256" } as const;

const utf8 = (text: string): Bytes => new TextEncoder().encode(text) as Bytes;
export const toBase64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const fromBase64 = (text: string): Bytes => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const join = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
async function hkdf(salt: Bytes, secret: Bytes, info: Bytes, bytes: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

/** Chiffre un message pour un appareil. `own` et `salt` ne servent qu'à rejouer l'exemple de la norme dans les tests. */
export async function seal(text: string, device: { p256dh: string; auth: string }, own?: CryptoKeyPair, salt: Bytes = crypto.getRandomValues(new Uint8Array(16))): Promise<Bytes> {
  const pair = own ?? ((await crypto.subtle.generateKey(CURVE, true, ["deriveBits"])) as CryptoKeyPair);
  const mine = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  const theirs = fromBase64(device.p256dh);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirs, CURVE, false, []) }, pair.privateKey, 256));
  const secret = await hkdf(fromBase64(device.auth), shared, join(utf8("WebPush: info\0"), theirs, mine), 32);
  const [key, nonce] = await Promise.all([hkdf(salt, secret, utf8("Content-Encoding: aes128gcm\0"), 16), hkdf(salt, secret, utf8("Content-Encoding: nonce\0"), 12)]);
  const aes = await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, join(utf8(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, body);
}

interface SiteKey {
  public: string;
  private: string;
  site: string;
}
const readKey = (env: AppEnv["Bindings"]): Promise<SiteKey | null> => env.DB.prepare("SELECT public, private, site FROM push_key WHERE id = 1").first<SiteKey>();

/** La clé du site, créée à la première demande. Deux demandes en même temps n'en gardent qu'une. */
async function siteKey(c: Ctx): Promise<SiteKey> {
  const known = await readKey(c.env);
  if (known) return known;
  const pair = (await crypto.subtle.generateKey(SIGN, true, ["sign", "verify"])) as CryptoKeyPair;
  const open = toBase64(new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer));
  await c.env.DB.prepare("INSERT OR IGNORE INTO push_key (id, public, private, site) VALUES (1, ?, ?, ?)").bind(open, JSON.stringify(await crypto.subtle.exportKey("jwk", pair.privateKey)), new URL(c.req.url).origin).run();
  return (await readKey(c.env))!;
}

async function sign(key: SiteKey, audience: string, now: number): Promise<string> {
  const text = [{ typ: "JWT", alg: "ES256" }, { aud: audience, exp: Math.floor((now + 12 * HOUR) / 1000), sub: key.site }].map((part) => toBase64(utf8(JSON.stringify(part)))).join(".");
  const secret = await crypto.subtle.importKey("jwk", JSON.parse(key.private) as JsonWebKey, SIGN, false, ["sign"]);
  return `${text}.${toBase64(new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, secret, utf8(text))))}`;
}

export interface Notice {
  to: string;
  title: string;
  body: string;
  open: Opening;
  /** Deux messages du même sujet ne s'empilent pas */
  tag: string;
}

/** Envoie des notifications. Un appareil qui n'existe plus est oublié, et rien n'échoue pour autant. */
export async function notify(env: AppEnv["Bindings"], notices: readonly Notice[], now = Date.now()): Promise<void> {
  if (!notices.length) return;
  const key = await readKey(env);
  if (!key) return;
  const people = [...new Set(notices.map((n) => n.to))];
  const { results } = await env.DB.prepare(`SELECT endpoint, user_id, p256dh, auth FROM devices WHERE user_id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(people)).all<{ endpoint: string; user_id: string; p256dh: string; auth: string }>();
  await Promise.all(
    notices.flatMap(({ to, ...message }) =>
      results.filter((d) => d.user_id === to).map(async (d) => {
        try {
          const res = await fetch(d.endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/octet-stream", "Content-Encoding": "aes128gcm", TTL: String(KEEP), Urgency: "normal", Authorization: `vapid t=${await sign(key, new URL(d.endpoint).origin, now)}, k=${key.public}` },
            body: await seal(JSON.stringify(message), d),
          });
          if (res.status === 404 || res.status === 410) await env.DB.prepare("DELETE FROM devices WHERE endpoint = ?").bind(d.endpoint).run();
        } catch {
          /* Le service ne répond pas : le message se retrouve de toute façon dans l'appli */
        }
      }),
    ),
  );
}

/** Répond d'abord, prévient ensuite. */
export async function after(c: Ctx, work: Promise<void>): Promise<void> {
  try {
    c.executionCtx.waitUntil(work);
  } catch {
    await work;
  }
}

export const push = new Hono<AppEnv>();
push.use(requireSession);

push.get("/key", async (c) => c.json({ key: (await siteKey(c)).public }));

push.post("/device", async (c) => {
  const { endpoint, p256dh, auth } = await readBody(c, deviceSchema);
  const user = c.get("user");
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT OR REPLACE INTO devices (endpoint, user_id, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?)").bind(endpoint, user.id, p256dh, auth, Date.now()),
    c.env.DB.prepare(`DELETE FROM devices WHERE user_id = ?1 AND endpoint NOT IN (SELECT endpoint FROM devices WHERE user_id = ?1 ORDER BY created_at DESC LIMIT ${MAX_DEVICES})`).bind(user.id),
  ]);
  return c.body(null, 204);
});

push.post("/device/forget", async (c) => {
  const { endpoint } = await readBody(c, forgetDeviceSchema);
  await c.env.DB.prepare("DELETE FROM devices WHERE endpoint = ? AND user_id = ?").bind(endpoint, c.get("user").id).run();
  return c.body(null, 204);
});

push.put("/reminder", async (c) => {
  const { day, paid } = await readBody(c, reminderSchema);
  await c.env.DB.prepare("UPDATE users SET saving_day = ?, paid_month = ? WHERE id = ?").bind(day, paid, c.get("user").id).run();
  return c.body(null, 204);
});

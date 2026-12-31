import { readdirSync, readFileSync } from "node:fs";
import type { D1Database } from "@cloudflare/workers-types";
import { getPlatformProxy } from "wrangler";
import { app } from "../server/index";

const ORIGIN = "https://pm.test";
export const key = (n: number): string => n.toString(16).padStart(64, "0");

export async function startServer(signupCode = "PREMIER-CODE") {
  /* La vraie base D1, en mémoire */
  const proxy = await getPlatformProxy<{ DB: D1Database }>({ configPath: "tests/wrangler.jsonc", persist: false });
  const { DB } = proxy.env;
  const folder = "server/migrations";
  const sql = readdirSync(folder).sort().map((file) => readFileSync(`${folder}/${file}`, "utf8")).join("\n").replace(/^--.*$/gm, "");
  await DB.batch(sql.split(";").map((s) => s.trim()).filter(Boolean).map((s) => DB.prepare(s)));
  const env = { DB, SIGNUP_CODE: signupCode };

  /** Un navigateur : il garde son cookie d'un appel à l'autre. */
  const browser = (ip = "1.1.1.1", origin: string | null = ORIGIN) => {
    let cookie = "";
    const call = async <T = unknown>(method: string, path: string, body?: unknown): Promise<{ status: number; body: T; res: Response }> => {
      const headers: Record<string, string> = { "cf-connecting-ip": ip, "content-type": "application/json" };
      if (cookie) headers.cookie = cookie;
      if (origin) headers.origin = origin;
      const res = await app.request(`${ORIGIN}/api${path}`, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }, env);
      const set = res.headers.get("set-cookie");
      if (set) cookie = /Max-Age=0/.test(set) ? "" : set.split(";")[0]!;
      const text = await res.clone().text();
      return { status: res.status, body: (text ? JSON.parse(text) : null) as T, res };
    };
    return {
      get: <T>(p: string) => call<T>("GET", p),
      post: <T>(p: string, b: unknown = {}) => call<T>("POST", p, b),
      put: <T>(p: string, b: unknown) => call<T>("PUT", p, b),
      del: <T>(p: string) => call<T>("DELETE", p),
      get cookie() { return cookie; },
      set cookie(v: string) { cookie = v; },
    };
  };
  return { env, DB, browser, stop: () => proxy.dispose() };
}

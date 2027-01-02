import { readdirSync, readFileSync } from "node:fs";
import type { D1Database } from "@cloudflare/workers-types";
import { getPlatformProxy } from "wrangler";
import type { Group, Me } from "@shared/api";
import type { Bet, Slate } from "@shared/bets";
import { app } from "../server/index";
import { parisDay } from "../server/stakes";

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

type Server = Awaited<ReturnType<typeof startServer>>;
export type Person = ReturnType<Server["browser"]> & { id: string };
export const DAY = 86_400_000;
export const inDays = (n: number): string => parisDay(Date.now() + n * DAY);

/** Quatre amis dans un même groupe, et Eve, seule ailleurs. */
export async function startFriends() {
  const s = await startServer();
  const signUp = async (pseudo: string, code: string, n: number): Promise<Person> => {
    const b = s.browser(`5.0.0.${n}`);
    return Object.assign(b, { id: (await b.post<Me>("/account", { pseudo, key: key(n), code })).body.id });
  };
  const lou = await signUp("Lou", "PREMIER-CODE", 1);
  await lou.post("/groups", { name: "Les potes" });
  const { id: group, code } = (await lou.get<Group[]>("/groups")).body[0]!;
  const [sam, max, zoe] = [await signUp("Sam", code, 2), await signUp("Max", code, 3), await signUp("Zoe", code, 4)];
  const eve = await signUp("Eve", "PREMIER-CODE", 5);
  await eve.post("/groups", { name: "Ailleurs" });

  const slate = async (p: Person): Promise<Slate> => (await p.get<Slate>("/bets")).body;
  const find = async (p: Person, id: string): Promise<Bet | undefined> => (await slate(p)).bets.find((b) => b.id === id);
  const send = (from: Person, to: Person, more: object = {}) => from.post<{ id: string; error: string }>("/bets", { to: to.id, text: "Je cours 10 km", stake: { euros: 5 }, endsOn: inDays(7), ...more });
  /** Un défi lancé et accepté. */
  const start = async (from: Person, to: Person, more: object = {}): Promise<string> => {
    const { id } = (await send(from, to, more)).body;
    await to.post(`/bets/${id}/answer`, { yes: true });
    return id;
  };
  /** Un défi joué jusqu'au bout. */
  const beat = async (winner: Person, loser: Person, more: object = {}): Promise<string> => {
    const id = await start(winner, loser, more);
    await loser.post(`/bets/${id}/result`, { won: false });
    return id;
  };
  /** Repart d'une ardoise vide, sans champion. */
  const wipe = () => s.DB.batch(["votes", "debts", "bets", "belts", "sides", "polls"].map((t) => s.DB.prepare(`DELETE FROM ${t}`)));
  return { s, group, lou, sam, max, zoe, eve, slate, find, send, start, beat, wipe };
}

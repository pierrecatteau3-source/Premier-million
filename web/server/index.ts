import { Hono } from "hono";
import { account } from "./account";
import { belts } from "./belts";
import { askResults, bets, debts, remindSaving, settleDue } from "./bets";
import { brokers } from "./brokers";
import { UserError, type AppEnv } from "./env";
import { groups } from "./groups";
import { polls } from "./polls";
import { prices } from "./prices";
import { notify, push } from "./push";
import { DAY } from "./security";

export const app = new Hono<AppEnv>().basePath("/api");

app.use(async (c, next) => {
  /* Une autre page ne peut ni agir ni lire à la place de quelqu'un */
  if (c.req.method !== "GET" && c.req.header("origin") !== new URL(c.req.url).origin) throw new UserError(403, "Demande refusée");
  await next();
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
});

app.route("/", account);
app.route("/brokers", brokers);
app.route("/groups", groups);
app.route("/bets", bets);
app.route("/debts", debts);
app.route("/polls", polls);
app.route("/belts", belts);
app.route("/push", push);
app.route("/prices", prices);

app.notFound((c) => c.json({ error: "Adresse inconnue" }, 404));
app.onError((error, c) => {
  if (error instanceof UserError) return c.json({ error: error.message }, error.status);
  /* Le détail reste dans le journal du serveur : ni pseudo, ni actif, ni montant */
  console.error(c.req.method, c.req.path.replace(/[0-9a-f-]{36}/g, ":id"), error.name, error.message);
  return c.json({ error: "Un souci côté serveur. Réessaie dans un instant." }, 500);
});

/** Le ménage de la nuit. */
export async function cleanUp(env: AppEnv["Bindings"], now = Date.now()): Promise<void> {
  await env.DB.batch([
    ...["sessions", "attempts", "resets"].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE expires_at <= ?`).bind(now)),
    env.DB.prepare("DELETE FROM price_cache WHERE fetched_at < ?").bind(now - 45 * DAY),
  ]);
}

/** Ce que le serveur fait tout seul. La nuit : le ménage. Le matin : le rappel du versement. Le soir : les paris arrivés au bout. */
export async function onSchedule(time: number, env: AppEnv["Bindings"]): Promise<void> {
  const hour = new Date(time).getUTCHours();
  if (hour < 6) await cleanUp(env, time);
  const notices = hour < 6 ? [] : hour < 12 ? await remindSaving(env, time) : await askResults(env, time);
  await notify(env, [...(await settleDue(env, time)), ...notices]);
}

export default {
  fetch: app.fetch,
  scheduled: ({ scheduledTime }: { scheduledTime: number }, env: AppEnv["Bindings"]) => onSchedule(scheduledTime, env),
};

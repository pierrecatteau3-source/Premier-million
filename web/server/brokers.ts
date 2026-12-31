import { Hono } from "hono";
import { brokerSchema, type BrokerRequest } from "@shared/api";
import { readBody, type AppEnv } from "./env";
import { countAttempt, DAY } from "./security";
import { requireAdmin, requireSession } from "./session";

/** Les courtiers demandés. La base ne garde que leur nom : rien ne dit qui a demandé. */
export const brokers = new Hono<AppEnv>();
brokers.use(requireSession);

const MOST = 500;

brokers.post("/", async (c) => {
  const { name } = await readBody(c, brokerSchema);
  await countAttempt(c, `broker:${c.get("user").id}`, 10, DAY);
  await c.env.DB.prepare(
    `INSERT INTO broker_requests (name_key, name, count, asked_at)
     SELECT ?1, ?2, 1, ?3 WHERE (SELECT COUNT(*) FROM broker_requests) < ?4 OR EXISTS (SELECT 1 FROM broker_requests WHERE name_key = ?1)
     ON CONFLICT(name_key) DO UPDATE SET count = count + 1, asked_at = excluded.asked_at`,
  )
    .bind(name.normalize("NFKC").toLowerCase(), name, Date.now(), MOST)
    .run();
  return c.body(null, 204);
});

brokers.get("/", requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare("SELECT name, count FROM broker_requests ORDER BY count DESC, asked_at DESC LIMIT 50").all<BrokerRequest>();
  return c.json(results);
});

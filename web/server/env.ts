import type { D1Database } from "@cloudflare/workers-types";
import type { Context, Next } from "hono";
import type * as z from "zod/mini";

export interface User {
  id: string;
  pseudo: string;
  isAdmin: boolean;
  createdAt: number;
}

export type AppEnv = {
  Bindings: { DB: D1Database; SIGNUP_CODE?: string };
  Variables: { user: User };
};
export type Ctx = Context<AppEnv>;
export type Middleware = (c: Ctx, next: Next) => Promise<Response | void>;

/** Une erreur dont le message peut être montré tel quel. */
export class UserError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 429 | 502,
    message: string,
  ) {
    super(message);
  }
}

/** Lit et vérifie le corps d'une requête. */
export async function readBody<T extends z.ZodMiniType>(c: Ctx, schema: T): Promise<z.output<T>> {
  const parsed = schema.safeParse(await c.req.json().catch(() => null));
  if (parsed.success) return parsed.data;
  const message = parsed.error.issues[0]?.message;
  throw new UserError(400, message && !message.startsWith("Invalid") ? message : "Demande invalide");
}

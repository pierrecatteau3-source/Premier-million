import { MAX_BETWEEN, type Stake } from "@shared/bets";
import { UserError, type Ctx } from "./env";
import { DAY } from "./security";

/** Le jour et le mois à Paris : le serveur, lui, vit à l'heure de Londres. */
export const parisDay = (now: number): string => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export const stakeOf = (r: { euros: number | null; thing: string | null }): Stake => (r.euros === null ? { thing: r.thing ?? "" } : { euros: r.euros });
export const columns = (s: Stake): [number | null, string | null] => ("euros" in s ? [s.euros, null] : [null, s.thing]);

export const LIVE = "('sent', 'on', 'claimed', 'vote')";
/** Ce qui est en jeu ou à régler entre deux personnes, en euros. `a` et `b` : deux colonnes ou deux paramètres, jamais une valeur reçue. */
export const between = (a: string, b: string): string =>
  `((SELECT COALESCE(SUM(euros), 0) FROM bets WHERE state IN ${LIVE} AND ((from_id = ${a} AND to_id = ${b}) OR (from_id = ${b} AND to_id = ${a})))
  + (SELECT COALESCE(SUM(euros), 0) FROM debts WHERE state <> 'paid' AND ((from_id = ${a} AND to_id = ${b}) OR (from_id = ${b} AND to_id = ${a})))
  + (SELECT COALESCE(SUM(p.euros), 0) FROM polls p JOIN sides x ON x.poll_id = p.id JOIN sides y ON y.poll_id = p.id WHERE p.state = 'on' AND x.user_id = ${a} AND y.user_id = ${b} AND x.yes <> y.yes))`;
export const tooMuch = (who = "Vous avez"): UserError => new UserError(409, `${who} déjà ${MAX_BETWEEN} € en jeu ou à régler entre vous. Réglez d'abord, ou pariez une pizza.`);

export function checkDay(endsOn: string, now: number): void {
  if (endsOn < parisDay(now) || endsOn > parisDay(now + 366 * DAY)) throw new UserError(400, "Choisis une date d'ici un an");
}

export async function requireFriend(c: Ctx, id: string): Promise<void> {
  const me = c.get("user").id;
  const row = id === me ? null : await c.env.DB.prepare("SELECT 1 FROM members a JOIN members b ON b.group_id = a.group_id WHERE a.user_id = ? AND b.user_id = ?").bind(me, id).first();
  if (!row) throw new UserError(403, "Il faut partager un groupe avec cette personne");
}

export async function requireMember(c: Ctx, group: string): Promise<void> {
  const row = await c.env.DB.prepare("SELECT 1 FROM members WHERE group_id = ? AND user_id = ?").bind(group, c.get("user").id).first();
  if (!row) throw new UserError(403, "Ce groupe n'est pas le tien");
}

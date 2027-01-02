import { monthOf } from "./dates";
import type { Facts } from "./types";

/** Ce que le serveur retient pour rappeler le versement : le jour, et le dernier mois où un achat est noté. Jamais combien. */
export function reminderOf({ profile, movements }: Pick<Facts, "profile" | "movements">, today: string): { day: number | null; paid: string | null } {
  if (!profile.savingDay) return { day: null, paid: null };
  const month = monthOf(today);
  return { day: profile.savingDay, paid: movements.some((m) => m.type === "buy" && monthOf(m.date) === month) ? month : null };
}

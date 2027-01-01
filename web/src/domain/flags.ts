import { monthOf } from "./dates";
import type { Progress } from "./types";
import type { Ledger } from "./valuation";

/** Les drapeaux de la montagne. Leur rang fait avancer le monde : voir `mondeDe` dans le moteur. */
export const FLAGS = [1_000, 2_500, 5_000, 10_000, 20_000, 30_000, 50_000, 75_000, 100_000, 150_000, 250_000, 400_000, 600_000, 800_000, 1_000_000];

export const planted = (total: number): number => FLAGS.filter((f) => f <= total).length;

/** L'avancée vers le drapeau suivant, de 0 à 1. Après une baisse, elle repart de zéro : les drapeaux plantés le restent. */
export function toNext(total: number, flags: number): number {
  const from = FLAGS[flags - 1] ?? 0;
  const to = FLAGS[flags];
  return to ? Math.max(0, Math.min(1, (total - from) / (to - from))) : 1;
}

/** Le plus haut qu'aient atteint les placements, jour après jour. */
function peak(ledger: Ledger): number {
  const first = ledger.firstDate;
  return first && first <= ledger.today ? Math.max(...ledger.curve(first, Infinity).map((p) => p.value)) : 0;
}

type Held = Pick<Progress, "flags" | "aside">;

/**
 * Un drapeau planté le reste, même si le marché baisse ou si l'argent de côté est dépensé. Il ne part que si l'historique
 * lui-même est corrigé : une faute de frappe ne laisse pas une montagne couverte de drapeaux.
 */
export function keepFlags(held: Held, ledger: Ledger, total: number, emergencyFund: number): Held {
  const aside = Math.max(held.aside, emergencyFund);
  const now = planted(total);
  const flags = now >= held.flags || !ledger.movements.length ? Math.max(now, held.flags) : Math.max(now, Math.min(held.flags, planted(peak(ledger) + aside)));
  return flags === held.flags && aside === held.aside ? held : { flags, aside };
}

/** Le mois où les placements ont passé chaque drapeau. null s'ils ne l'ont jamais fait seuls, sans l'argent de côté. */
export function flagMonths(ledger: Ledger): (string | null)[] {
  const months = ledger.months();
  const today = monthOf(ledger.today);
  return FLAGS.map((f) => months.find((m) => m.month <= today && m.value >= f)?.month ?? null);
}

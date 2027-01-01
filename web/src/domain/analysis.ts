import type { PerPillar } from "./types";

/** Agitation des prix, part facile à revendre, et chute dans le scénario de tempête. Ordre : actions, crypto, immobilier, autre */
const VOLATILITY: PerPillar = [15, 65, 8, 5];
const ILLIQUIDITY: PerPillar = [0.1, 0.15, 0.75, 0.1];
export const STORM_DROP: PerPillar = [0.3, 0.6, 0.05, 0];

export const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);
export const weights = (values: PerPillar): PerPillar => {
  const total = sum(values);
  return values.map((v) => (total > 0 ? v / total : 0)) as PerPillar;
};

export interface Risk {
  /** Sur 100 */
  score: number;
  volatility: number;
  concentration: number;
  illiquidity: number;
}

export function risk(share: PerPillar): Risk {
  if (sum(share) <= 0) return { score: 0, volatility: 0, concentration: 0, illiquidity: 0 };
  const volatility = Math.min(sum(share.map((w, i) => (w * VOLATILITY[i]!) / 10)), 5) * 10;
  const concentration = Math.min(sum(share.map((w) => w * w)) * 2, 2) * 10;
  const illiquidity = Math.min(sum(share.map((w, i) => w * ILLIQUIDITY[i]!)) * 2, 2) * 10;
  return { score: Math.round(volatility + concentration + illiquidity), volatility, concentration, illiquidity };
}

export interface Path {
  /** null : pas en 50 ans */
  months: number | null;
  /** Une valeur par an, la première aujourd'hui */
  grown: number[];
  /** La même épargne, sans rendement */
  saved: number[];
}

/** La route vers un montant, avec l'épargne et le rendement choisis par la personne. L'épargne ne bouge pas. */
export function pathTo(target: number, wealth: number, monthlySaving: number, yearlyRate: number): Path {
  const LONGEST = 600;
  const next = (value: number, rate: number): number => value * (1 + rate / 12) + monthlySaving;
  let months = 0;
  for (let v = wealth; v < target && months < LONGEST; months++) v = next(v, yearlyRate);
  const never = months >= LONGEST;
  const years = never ? 40 : Math.max(5, Math.ceil(months / 12) + 2);
  const follow = (rate: number): number[] => {
    const out = [wealth];
    for (let m = 1, v = wealth; m <= years * 12; m++) {
      v = next(v, rate);
      if (m % 12 === 0) out.push(v);
    }
    return out;
  };
  return { months: never ? null : months, grown: follow(yearlyRate), saved: follow(0) };
}

/** À une cible près : l'écart toléré, en points. */
export const TOLERANCE = 2;

export interface Balance {
  /** Ce qu'il faut ajouter à chaque pilier pour que tout tombe juste, sans rien vendre */
  missing: PerPillar;
  total: number;
  /** La part de l'épargne du mois qui revient à chaque pilier */
  monthly: PerPillar;
  balanced: boolean;
}

export const isBalanced = (values: PerPillar, targets: PerPillar): boolean => sum(values) > 0 && weights(values).every((w, i) => Math.abs(w * 100 - targets[i]!) <= TOLERANCE);

/** Découpe une somme en montants ronds, à 5 € près, sans qu'il manque un euro au total. */
function shareOut(amount: number, ratio: number[]): PerPillar {
  const exact = ratio.map((r) => (amount * r) / 5);
  const parts = exact.map((x) => Math.floor(x + 1e-9) * 5);
  let left = amount - sum(parts as PerPillar);
  for (const i of [0, 1, 2, 3].sort((a, b) => (exact[b]! % 1) - (exact[a]! % 1))) {
    if (left < 5 || !ratio[i]) continue;
    parts[i]! += 5;
    left -= 5;
  }
  parts[ratio.indexOf(Math.max(...ratio))]! += left;
  return parts as PerPillar;
}

export function balance(values: PerPillar, targets: PerPillar, monthlySaving: number): Balance {
  const full = Math.max(0, ...values.map((v, i) => (targets[i]! > 0 ? v / (targets[i]! / 100) : 0)));
  const missing = values.map((v, i) => Math.max(0, (full * targets[i]!) / 100 - v)) as PerPillar;
  const need = sum(missing);
  /* Tout est déjà droit, ou l'île est vide : on suit simplement les cibles */
  const ratio = need > 0 ? missing.map((v) => v / need) : targets.map((t) => t / 100);
  return {
    missing,
    total: need,
    monthly: shareOut(monthlySaving, ratio),
    balanced: isBalanced(values, targets),
  };
}

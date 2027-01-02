import type { PerPillar } from "./types";

/** Ce que perd chaque pilier quand tout chute d'un coup. Ordre : actions, crypto, immobilier, stable */
export const STORM_DROP: PerPillar = [0.3, 0.6, 0.05, 0];

export const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);
export const weights = (values: PerPillar): PerPillar => {
  const total = sum(values);
  return values.map((v) => (total > 0 ? v / total : 0)) as PerPillar;
};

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

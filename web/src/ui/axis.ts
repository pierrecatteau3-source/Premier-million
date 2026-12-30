/** L'échelle d'une courbe : bas et haut ronds, au plus près des valeurs, avec un trait au milieu. */
export function axis(min: number, max: number): [low: number, high: number] {
  if (max <= 0) return [0, 100];
  const spread = Math.max(max - Math.max(0, min), max * 0.02, 2);
  for (let power = 10 ** Math.floor(Math.log10(spread / 2)); ; power *= 10) {
    for (const k of [1, 2, 5]) {
      const step = k * power;
      const low = Math.floor(Math.max(0, min) / step) * step;
      if (low + 2 * step >= max) return [low, low + 2 * step];
    }
  }
}

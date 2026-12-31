import { eur, num } from "@/domain/format";

export const COLORS = ["#cc8f0e", "#c2492a", "#2f9e6e", "#4a8fe0"];
export const UP = "#7fb35a", DOWN = "#e0644c", LINE = "#e3b341";

/** Des graduations rondes, de la première sous le minimum à la première au-dessus du maximum. */
export interface Scale {
  low: number;
  high: number;
  marks: number[];
}
export function scale(min: number, max: number, count = 4): Scale {
  const rough = (max - min) / count || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].find((k) => k * power >= rough)! * power;
  const [first, last] = [Math.floor(min / step), Math.ceil(max / step)];
  const marks = Array.from({ length: last - first + 1 }, (_, i) => Math.round((first + i) * step * 100) / 100);
  return { low: marks[0]!, high: marks.at(-1)!, marks };
}

/** Où tombe un montant, de haut en bas, en pour cent. */
export const place = ({ low, high }: Scale, value: number): number => ((high - value) / (high - low || 1)) * 100;

/** « 1,2 M€ », « 52 k€ », « 9 500 € » */
function compact(n: number): string {
  const [size, sign] = [Math.abs(n), n < 0 ? "−" : ""];
  return sign + (size >= 1e6 ? `${num(size / 1e6, size % 1e6 ? 1 : 0)}\u00a0M€` : size >= 1e4 ? `${num(size / 1e3, size % 1e3 ? 1 : 0)}\u00a0k€` : eur(size));
}
/** Les graduations d'un axe. En entier quand l'arrondi les rendrait fausses. */
export const labels = (marks: number[]): string[] => {
  const fine = marks.some((m) => (Math.abs(m) >= 1e6 ? m % 1e5 : Math.abs(m) >= 1e4 ? m % 100 : 0) !== 0);
  return marks.map(fine ? eur : compact);
};

export const trace = (points: [x: number, y: number][]): string => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
/** Une étiquette au bord ne dépasse pas du dessin. */
export const shift = (x: number): string => `translateX(${x < 6 ? "0" : x > 94 ? "-100%" : "-50%"})`;
/** La couleur d'un gain, d'une perte, ou d'un zéro. */
export const tone = (n: number): string => {
  const thousandths = Math.round(n * 1000);
  return thousandths < 0 ? "o-perte" : thousandths > 0 ? "o-gain" : "o-doux";
};

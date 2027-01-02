const NBSP = "\u00a0";
const clean = (s: string): string => s.replace(/[\u202f\u00a0]/g, NBSP);

export const num = (n: number, digits = 0): string =>
  clean((Object.is(n, -0) ? 0 : n).toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits }));
export const whole = (n: number): string => num(Math.round(n) || 0);
export const eur = (n: number): string => `${whole(n)}${NBSP}€`;
/** Une somme lointaine : trois chiffres suffisent, le reste serait faux. */
export const about = (n: number): string => eur(Number(n.toPrecision(3)));
/** Un prix unitaire garde ses centimes, plus de décimales s'il est minuscule, et aucune s'il est énorme. */
export const price = (n: number): string => `${num(n, n !== 0 && Math.abs(n) < 1 ? 4 : Math.abs(n) >= 10_000 ? 0 : 2)}${NBSP}€`;
export const signed = (n: number): string => `${Math.round(n) < 0 ? "−" : "+"}${eur(Math.abs(n))}`;
export const percent = (ratio: number, digits = 1): string => {
  const text = num(Math.abs(ratio) * 100, digits);
  return `${ratio < 0 && Number(text.replace(",", ".")) !== 0 ? "−" : "+"}${text}${NBSP}%`;
};
/** Une part d'un tout, sans signe : « 42 % ». */
export const proportion = (ratio: number): string => `${whole(ratio * 100)}${NBSP}%`;
export const quantity = (n: number): string => clean(n.toLocaleString("fr-FR", { maximumFractionDigits: 8 }));
export const plural = (n: number, one: string, many = `${one}s`): string => `${whole(n)} ${Math.abs(n) > 1 ? many : one}`;

/** Lit un nombre tapé à la française : « 1 200,50 € » vaut 1200.5. Renvoie null si ce n'est pas un nombre. */
export function readNumber(text: string): number | null {
  const s = text.replace(/[\s\u202f\u00a0€]/g, "").replace(",", ".");
  return /^\d+(\.\d+)?$|^\.\d+$/.test(s) ? Number(s) : null;
}

import { isIsoDate } from "@/domain/dates";
import { readNumber } from "@/domain/format";

/** Les vérifications communes à tous les formulaires. Un message vide veut dire que tout va bien. */
export const MIN_DATE = "1990-01-01";
export const dateFault = (date: string, today: string): string => (!isIsoDate(date) || date < MIN_DATE ? "Donne une date valable" : date > today ? "Cette date n'est pas encore passée" : "");
export const positive = (text: string, what: string): string => {
  const n = readNumber(text);
  return n === null || n <= 0 ? `Donne ${what}, en chiffres` : n > 1e12 ? "Ce nombre est trop grand" : "";
};
export const optional = (text: string): string => (text.trim() && readNumber(text) === null ? "Écris un nombre, ou laisse vide" : "");
export const amountOf = (text: string): number => readNumber(text) ?? 0;
export const birthFault = (text: string, today: string): string => {
  if (!text.trim()) return "";
  const year = amountOf(text);
  const now = Number(today.slice(0, 4));
  return Number.isInteger(year) && year >= now - 100 && year <= now - 10 ? "" : "Écris une année, comme 1995";
};
/** Un nombre déjà enregistré, réécrit comme on le taperait : « 80 000 », « 12,5 ». */
export const typed = (n: number): string => {
  if (!n) return "";
  const [whole, cents] = String(n).split(".");
  return whole!.replace(/\B(?=(\d{3})+$)/g, " ") + (cents ? `,${cents}` : "");
};

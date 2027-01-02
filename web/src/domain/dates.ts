import type { IsoDate } from "@shared/api";

const pad = (n: number): string => String(n).padStart(2, "0");

/** Le jour local, pas le jour UTC : à minuit passé en France, on est bien demain. */
export const toIso = (d: Date): IsoDate => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = (): IsoDate => toIso(new Date());

/** Midi local évite les sauts des changements d'heure. */
export const fromIso = (iso: IsoDate): Date => {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};

export const startOfDay = (iso: IsoDate): number => {
  const d = fromIso(iso);
  return d.setHours(0, 0, 0, 0);
};

export const isIsoDate = (text: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(text) && toIso(fromIso(text)) === text;

export const addDays = (iso: IsoDate, days: number): IsoDate => {
  const d = fromIso(iso);
  d.setDate(d.getDate() + days);
  return toIso(d);
};

export const daysBetween = (a: IsoDate, b: IsoDate): number => Math.round((fromIso(b).getTime() - fromIso(a).getTime()) / 86_400_000);

export const addMonths = (month: string, n: number): string => {
  const [y = 1970, m = 1] = month.split("-").map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
};

export const monthOf = (iso: IsoDate): string => iso.slice(0, 7);
export const endOfMonth = (month: string): IsoDate => addDays(`${addMonths(month, 1)}-01`, -1);

/** Le même jour, n mois plus tôt, ramené à la fin du mois s'il n'existe pas. */
export const monthsBefore = (iso: IsoDate, n: number): IsoDate => {
  const month = addMonths(monthOf(iso), -n);
  const last = endOfMonth(month);
  const same = `${month}-${iso.slice(8)}`;
  return same > last ? last : same;
};

/** Le lundi de la même semaine. */
export const mondayOf = (iso: IsoDate): IsoDate => addDays(iso, -((fromIso(iso).getDay() + 6) % 7));
/** Le prochain dimanche. Un dimanche, c'est celui d'après. */
export const nextSunday = (iso: IsoDate): IsoDate => addDays(mondayOf(iso), weekday(iso) === "dimanche" ? 13 : 6);
const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
export const weekday = (iso: IsoDate): string => DAYS[fromIso(iso).getDay()]!;

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export const monthName = (month: string): string => MONTHS[Number(month.slice(5, 7)) - 1] ?? "";
export const monthYear = (iso: string): string => `${monthName(iso)} ${iso.slice(0, 4)}`;
export const shortMonth = (iso: string): string => SHORT[Number(iso.slice(5, 7)) - 1] ?? "";
export const longDate = (iso: IsoDate): string => {
  const day = Number(iso.slice(8, 10));
  return `${day === 1 ? "1er" : day} ${monthYear(iso)}`;
};
/** « 31 janvier » */
export const dayAndMonth = (iso: IsoDate): string => longDate(iso).slice(0, -5);

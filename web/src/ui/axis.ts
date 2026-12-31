import { addDays, addMonths, monthOf, shortMonth, startOfDay, toIso } from "@/domain/dates";
import { num } from "@/domain/format";

/** Une courbe plate reste plate : en dessous d'un demi pour cent, un frémissement ne devient pas une montagne. */
const CALM = 0.005;

export interface Scale {
  low: number;
  high: number;
  /** Deux à cinq repères ronds, du bas vers le haut */
  marks: { value: number; label: string }[];
}

/** L'échelle d'une courbe : elle remplit la hauteur, et les repères ronds tombent où ils veulent. */
export function axis(min: number, max: number): Scale {
  const floor = Math.max(0, min);
  const spread = max > 0 ? Math.max(max - floor, max * CALM) : 100;
  const middle = max > 0 ? (floor + max) / 2 : 50;
  const low = Math.max(0, middle - spread * 0.56);
  const high = middle + spread * 0.56;
  const rough = (high - low) / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find((k) => k * power >= rough)! * power;
  /* Juste assez de décimales pour distinguer deux repères, et jamais une seule pour des euros */
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const marks: Scale["marks"] = [];
  for (let k = Math.ceil(low / step - 1e-9); k * step <= high; k++) marks.push({ value: k * step, label: `${num(k * step, digits === 1 ? 2 : digits)}\u00a0€` });
  return { low, high, marks };
}

export interface Tick {
  at: number;
  label: string;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MOST = 5;

/** Les repères du temps : des heures sur un jour, des jours sur une semaine ou un mois, des mois au-delà. Cinq au plus. */
export function timeTicks(from: number, to: number): Tick[] {
  const span = to - from;
  const first = toIso(new Date(from));
  const all: Tick[] = [];
  if (span <= 1.5 * DAY) {
    const step = [1, 2, 3, 6].find((h) => span / HOUR / h <= MOST) ?? 6;
    for (let at = startOfDay(first); at <= to; at += HOUR) {
      const hour = new Date(at).getHours();
      if (hour % step === 0) all.push({ at, label: hour ? `${hour} h` : "minuit" });
    }
  } else if (span <= 70 * DAY) {
    const week = span <= 8 * DAY;
    for (let day = first; startOfDay(day) <= to; day = addDays(day, 1))
      all.push({ at: startOfDay(day), label: week ? new Date(startOfDay(day)).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" }) : `${Number(day.slice(8))} ${shortMonth(day)}` });
  } else {
    const long = first.slice(0, 4) !== toIso(new Date(to)).slice(0, 4);
    for (let month = monthOf(first); startOfDay(`${month}-01`) <= to; month = addMonths(month, 1)) all.push({ at: startOfDay(`${month}-01`), label: `${shortMonth(month)}${long ? ` ${month.slice(0, 4)}` : ""}` });
  }
  const inside = all.filter((t) => t.at > from + span * 0.04 && t.at < from + span * 0.96);
  const every = Math.max(1, Math.ceil(inside.length / MOST));
  return inside.filter((_, i) => i % every === 0);
}

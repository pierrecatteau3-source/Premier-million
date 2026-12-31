import type { Period } from "@/domain/evolution";
import { circle } from "./tool/Icon";

interface Option {
  value: Period;
  name: string;
  /** « Gagné sur 1 an » */
  text: string;
  /** Le mot qui passe dans le titre quand on la choisit */
  said: string;
  /** Soleil, lune, planète en orbite, infini : un tracé, et ce qui est plein */
  line: string;
  fill: string;
}

export const PERIODS: Option[] = [
  { value: "day", name: "1 j", text: "sur 24 heures", said: "24 heures", line: "M12 2.4v2.4M12 19.2v2.4M2.4 12h2.4M19.2 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M5.2 18.8l1.7-1.7M17.1 6.9l1.7-1.7", fill: circle(12, 12, 4.4) },
  { value: "month", name: "1 mois", text: "sur 1 mois", said: "1 mois", line: "M20 14.6A8.6 8.6 0 1 1 9.4 4a7 7 0 0 0 10.6 10.6z", fill: "" },
  { value: "year", name: "1 an", text: "sur 1 an", said: "1 an", line: circle(12, 12, 8.6), fill: circle(12, 12, 3.2) + circle(18.1, 5.9, 3.1) },
  { value: "all", name: "Tout", text: "depuis le début", said: "Depuis le début", line: "M12 12c-2-2.7-3.6-4-5.6-4a4 4 0 0 0 0 8c2 0 3.6-1.3 5.6-4zM12 12c2 2.7 3.6 4 5.6 4a4 4 0 0 0 0-8c-2 0-3.6 1.3-5.6 4z", fill: "" },
];
export const periodOf = (value: Period): Option => PERIODS.find((p) => p.value === value)!;

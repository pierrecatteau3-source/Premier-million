import { addDays, nextSunday, weekday } from "@/domain/dates";
import { Choices } from "../parts/Choices";
import { Field } from "../parts/Field";

/** Le jour où l'on se dit qui a gagné. */
export type Day = "tonight" | "sunday" | "date";
export interface Until {
  day: Day;
  /** Le jour choisi à la main */
  date: string;
}
export const startUntil = (today: string, date?: string): Until => ({ day: date ? "date" : "sunday", date: date ?? addDays(today, 7) });
export const dayOf = ({ day, date }: Until, today: string): string => (day === "tonight" ? today : day === "sunday" ? nextSunday(today) : date);

export function When({ value, today, onChange }: { value: Until; today: string; onChange: (value: Until) => void }) {
  const options: { value: Day; name: string }[] = [{ value: "tonight", name: "Ce soir" }, { value: "sunday", name: weekday(today) === "dimanche" ? "Dimanche prochain" : "Dimanche" }, { value: "date", name: "Une date" }];
  return (
    <>
      <div className="champ"><span className="nom">On se dit qui a gagné</span><Choices wide label="On se dit qui a gagné" options={options} value={value.day} onChange={(day) => onChange({ ...value, day })} /></div>
      {value.day === "date" && <Field label="Le" type="date" value={value.date} min={today} max={addDays(today, 365)} onChange={(date) => onChange({ ...value, date })} />}
    </>
  );
}

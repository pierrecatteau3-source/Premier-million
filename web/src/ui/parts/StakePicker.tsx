import { useState } from "react";
import { THING_LENGTH, THINGS, type Stake } from "@shared/bets";
import { Choices } from "./Choices";
import { Field } from "./Field";

/** « une pizza » devient « Pizza ». */
const bare = (thing: string): string => thing.replace(/^une? (.)/, (_, first: string) => first.toUpperCase());
const KINDS = [{ value: "euros", name: "Euros" }, ...Object.keys(THINGS).map((t) => ({ value: t, name: bare(t) })), { value: "", name: "Autre" }];
const FIRST = 5;

/** Une mise qui part ou pas : une chose sans nom n'est pas une mise. */
export const isStake = (s: Stake): boolean => "euros" in s || s.thing.trim().length > 1;

/** Ce qu'on met en jeu : des euros, ou quelque chose qui se paie en vrai. */
export function StakePicker({ label, value, max, onChange }: { label: string; value: Stake; max: number; onChange: (stake: Stake) => void }) {
  const [kind, setKind] = useState("euros" in value ? "euros" : value.thing in THINGS ? value.thing : "");
  const choose = (next: string): void => {
    setKind(next);
    onChange(next === "euros" ? { euros: FIRST } : { thing: next });
  };
  return (
    <div className="champ mises">
      <div className="entete"><span className="nom">{label}</span>{"euros" in value && <output className="jeu num">{value.euros} €</output>}</div>
      <Choices wide label={label} options={KINDS} value={kind} onChange={choose} />
      {"euros" in value && <input type="range" aria-label={`${label}, en euros`} min={1} max={max} value={value.euros} onChange={(e) => onChange({ euros: Number(e.target.value) })} />}
      {kind === "" && "thing" in value && <Field label="Quoi ?" value={value.thing} maxLength={THING_LENGTH} placeholder="Un resto, une place de ciné…" onChange={(thing) => onChange({ thing })} />}
    </div>
  );
}

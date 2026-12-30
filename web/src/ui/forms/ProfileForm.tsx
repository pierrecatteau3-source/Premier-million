import { useState } from "react";
import { app, useApp } from "@/data/app";
import { weights } from "@/domain/analysis";
import { DEFAULT_TARGETS, type PerPillar, type Profile } from "@/domain/types";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { pillarName } from "../words";
import { amountOf, optional, positive, typed } from "./amounts";

export const GOALS = [500_000, 1_000_000, 2_000_000];

export const birthFault = (text: string, today: string): string => {
  if (!text.trim()) return "";
  const year = amountOf(text);
  const now = Number(today.slice(0, 4));
  return Number.isInteger(year) && year >= now - 100 && year <= now - 10 ? "" : "Écris une année, comme 1995";
};

/** Les parts d'aujourd'hui, arrondies, et 100 au total. */
function today100(pillars: PerPillar): PerPillar {
  const parts = weights(pillars).map((w) => Math.round(w * 100)) as PerPillar;
  parts[parts.indexOf(Math.max(...parts))]! += 100 - parts.reduce((a, b) => a + b, 0);
  return parts;
}

/** Tout le profil d'un coup : épargne, réserve, cibles. Les cibles restent vides tant qu'elles ne sont pas choisies. */
export function ProfileForm({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const p = facts.profile;
  const today = view.ledger.today;
  const [saving, setSaving] = useState(typed(p.monthlySaving));
  const [goal, setGoal] = useState(typed(p.goal));
  const [birth, setBirth] = useState(typed(p.birthYear));
  const [fund, setFund] = useState(typed(p.emergencyFund));
  const [spend, setSpend] = useState(typed(p.monthlyExpenses));
  const [targets, setTargets] = useState(p.targets.map((t) => (p.targetsChosen ? String(t).replace(".", ",") : "")));
  const [tried, setTried] = useState(false);
  const values = targets.map(amountOf) as PerPillar;
  const chosen = targets.some((t) => t.trim());
  const total = Math.round(values.reduce((a, b) => a + b, 0) * 10) / 10;
  const faults = {
    saving: optional(saving), fund: optional(fund), spend: optional(spend), birth: birthFault(birth, today),
    goal: positive(goal, "ton objectif") || (amountOf(goal) < 1000 ? "Vise au moins 1 000 €" : ""),
    targets: !chosen ? "" : targets.some((t) => optional(t)) ? "Écris des nombres entre 0 et 100" : total !== 100 ? `Le total doit faire 100 %. Il fait ${String(total).replace(".", ",")} %.` : "",
  };
  const show = (key: keyof typeof faults): string | undefined => (tried && faults[key]) || undefined;
  const save = (): void => {
    if (Object.values(faults).some(Boolean)) return setTried(true);
    const next: Profile = { ...p, monthlySaving: amountOf(saving), goal: amountOf(goal), birthYear: amountOf(birth), emergencyFund: amountOf(fund), monthlyExpenses: amountOf(spend), ...(chosen ? { targets: values, targetsChosen: true } : {}) };
    app.commit((f) => ({ ...f, profile: next }));
    onClose();
  };
  return (
    <Dialog title="Ton profil" onClose={onClose}>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="paire">
          <Field label="Épargne chaque mois" unit="€" inputMode="decimal" value={saving} onChange={setSaving} placeholder="0" error={show("saving")} help="Ce que tu comptes placer. Les quêtes et les projections en partent." />
          <Field label="Année de naissance" inputMode="numeric" value={birth} onChange={setBirth} placeholder="1995" error={show("birth")} />
        </div>
        <Field label="Objectif" unit="€" inputMode="decimal" value={goal} onChange={setGoal} error={show("goal")} />
        <div className="paire">
          <Field label="Argent de côté" unit="€" inputMode="decimal" value={fund} onChange={setFund} placeholder="0" error={show("fund")} help="Livret A, LDD… Ta réserve compte dans le total de l'Accueil, pas dans tes placements." />
          <Field label="Dépenses du mois" unit="€" inputMode="decimal" value={spend} onChange={setSpend} placeholder="0" error={show("spend")} />
        </div>
        <fieldset className="champ">
          <legend>Ta répartition cible</legend>
          <p className="petit">La part que tu vises pour chaque pilier. Laisse vide si tu ne sais pas encore.</p>
          <div className="sujets" style={{ marginTop: 8 }}>
            <button type="button" className="puce" onClick={() => setTargets(DEFAULT_TARGETS.map(String))}>Une répartition courante</button>
            {view.context.value > 0 && <button type="button" className="puce" onClick={() => setTargets(today100(view.context.pillars).map(String))}>Comme aujourd'hui</button>}
          </div>
          <div className="paire" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginTop: 8 }}>
            {targets.map((t, i) => <Field key={i} label={pillarName(i)} unit="%" inputMode="decimal" value={t} placeholder="0" onChange={(v) => setTargets(targets.map((x, j) => (j === i ? v : x)))} />)}
          </div>
          <span className={tried && faults.targets ? "faute" : "aide-champ"} role={tried && faults.targets ? "alert" : undefined}>{tried && faults.targets ? faults.targets : chosen ? `Total : ${String(total).replace(".", ",")} %.` : "Le total doit faire 100 %."}</span>
        </fieldset>
        <button type="submit" className="or lien">Enregistrer</button>
      </form>
    </Dialog>
  );
}

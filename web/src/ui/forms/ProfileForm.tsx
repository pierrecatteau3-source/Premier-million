import { useState } from "react";
import { app, useApp } from "@/data/app";
import { DEFAULT_TARGETS, type PerPillar, type Profile } from "@/domain/types";
import { Choices } from "../parts/Choices";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { goalName, pillarName } from "../words";
import { amountOf, optional, positive, typed } from "./amounts";

export const GOALS = [500_000, 1_000_000, 2_000_000];
const GOAL_OPTIONS = GOALS.map((value) => ({ value, name: goalName(value) }));

export const birthFault = (text: string, today: string): string => {
  if (!text.trim()) return "";
  const year = amountOf(text);
  const now = Number(today.slice(0, 4));
  return Number.isInteger(year) && year >= now - 100 && year <= now - 10 ? "" : "Écris une année, comme 1995";
};

/** Tout le profil d'un coup : épargne, réserve, cibles. */
export function ProfileForm({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const p = facts.profile;
  const today = view.ledger.today;
  const [saving, setSaving] = useState(typed(p.monthlySaving));
  const [goal, setGoal] = useState(typed(p.goal));
  const [birth, setBirth] = useState(typed(p.birthYear));
  const [fund, setFund] = useState(typed(p.emergencyFund));
  const [spend, setSpend] = useState(typed(p.monthlyExpenses));
  const [targets, setTargets] = useState(p.targets.map((t) => String(t).replace(".", ",")));
  const [tried, setTried] = useState(false);
  const values = targets.map(amountOf) as PerPillar;
  const total = Math.round(values.reduce((a, b) => a + b, 0) * 10) / 10;
  const faults = {
    saving: optional(saving), fund: optional(fund), spend: optional(spend), birth: birthFault(birth, today),
    goal: positive(goal, "ton objectif") || (amountOf(goal) < 1000 ? "Vise au moins 1 000 €" : ""),
    targets: targets.some((t) => optional(t)) ? "Écris des nombres entre 0 et 100" : total !== 100 ? `Le total doit faire 100 %. Il fait ${String(total).replace(".", ",")} %.` : "",
  };
  const show = (key: keyof typeof faults): string | undefined => (tried && faults[key]) || undefined;
  const save = (): void => {
    if (Object.values(faults).some(Boolean)) return setTried(true);
    const next: Profile = { ...p, monthlySaving: amountOf(saving), goal: amountOf(goal), birthYear: amountOf(birth), emergencyFund: amountOf(fund), monthlyExpenses: amountOf(spend), targets: values, targetsChosen: true };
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
          <Field label="Argent de côté" unit="€" inputMode="decimal" value={fund} onChange={setFund} placeholder="0" error={show("fund")} help="Livret A, LDD… Ta réserve, comptée à part de l'île." />
          <Field label="Dépenses du mois" unit="€" inputMode="decimal" value={spend} onChange={setSpend} placeholder="0" error={show("spend")} />
        </div>
        <fieldset className="champ">
          <legend>Ta répartition cible</legend>
          <div className="paire" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", marginTop: 8 }}>
            {targets.map((t, i) => <Field key={i} label={pillarName(i)} unit="%" inputMode="decimal" value={t} onChange={(v) => setTargets(targets.map((x, j) => (j === i ? v : x)))} />)}
          </div>
          <span className={tried && faults.targets ? "faute" : "aide-champ"} role={tried && faults.targets ? "alert" : undefined}>{tried && faults.targets ? faults.targets : `Total : ${String(total).replace(".", ",")} %. Une répartition courante : ${DEFAULT_TARGETS.join(", ")}.`}</span>
        </fieldset>
        <button type="submit" className="or lien">Enregistrer</button>
      </form>
    </Dialog>
  );
}

/** Le tout premier lancement : trois questions, et on peut les passer. */
export function WelcomeForm({ onClose }: { onClose: () => void }) {
  const { facts, me, view } = useApp();
  const today = view.ledger.today;
  const [saving, setSaving] = useState("");
  const [birth, setBirth] = useState("");
  const [goal, setGoal] = useState(facts.profile.goal);
  const [tried, setTried] = useState(false);
  const faults = { saving: optional(saving), birth: birthFault(birth, today) };
  const leave = (): void => {
    app.setMeta({ welcomed: true });
    onClose();
  };
  const save = (): void => {
    if (faults.saving || faults.birth) return setTried(true);
    app.commit((f) => ({ ...f, profile: { ...f.profile, goal, monthlySaving: amountOf(saving), birthYear: amountOf(birth) } }));
    leave();
  };
  return (
    <Dialog title={`Bienvenue, ${me?.pseudo ?? "chef"}`} onClose={leave}>
      <p style={{ marginTop: -6 }}>Cet archipel est à toi, et il est vide. Trois questions pour le dessiner, puis tu ajoutes ton premier placement.</p>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="champ"><span className="petit gras">Ton sommet</span><Choices label="Objectif" options={GOAL_OPTIONS} value={goal} onChange={setGoal} /></div>
        <div className="paire">
          <Field label="Tu places combien par mois ?" unit="€" inputMode="decimal" value={saving} onChange={setSaving} placeholder="300" error={(tried && faults.saving) || undefined} help="À peu près. Tu changeras quand tu veux." />
          <Field label="Ton année de naissance" inputMode="numeric" value={birth} onChange={setBirth} placeholder="1995" error={(tried && faults.birth) || undefined} help="Pour te dire à quel âge tu arrives." />
        </div>
        <p className="petit">Tes montants restent sur cet appareil. Le serveur ne voit que ton pseudo, ton niveau et tes succès.</p>
        <button type="submit" className="or lien">C'est parti</button>
        <button type="button" className="sombre lien" onClick={leave}>Plus tard</button>
      </form>
    </Dialog>
  );
}

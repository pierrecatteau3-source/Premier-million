import { useEffect, useRef, useState } from "react";
import { app, useApp } from "@/data/app";
import { push, usePush } from "@/data/push";
import { chapterOf } from "@/domain/chapters";
import { quantity } from "@/domain/format";
import { DEFAULT_TARGETS, type PerPillar, type Profile } from "@/domain/types";
import { isInstalled, isIos } from "../device";
import { amountOf, birthFault, optional, typed } from "../forms/amounts";
import { nav } from "../nav";
import { Choices } from "../parts/Choices";
import { Field } from "../parts/Field";
import { NotifyOffer } from "../parts/NotifyOffer";
import { useAction } from "../parts/useAction";
import { goalName, GOALS, pillarName } from "../words";

const PAUSE = 700;

/** Enregistre après une petite pause, en quittant le champ ou l'écran : jamais une valeur tapée à moitié. */
function useAutosave(save: () => void): { later: () => void; now: () => void } {
  const latest = useRef(save);
  latest.current = save;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const now = (): void => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    latest.current();
  };
  const later = (): void => {
    clearTimeout(timer.current);
    timer.current = setTimeout(now, PAUSE);
  };
  const leave = useRef(now);
  useEffect(() => leave.current, []);
  return { later, now };
}

/** Un jour du mois, ou rien. */
const dayFault = (text: string): string | undefined => (!text.trim() || (/^\d{1,2}$/.test(text.trim()) && amountOf(text) >= 1 && amountOf(text) <= 31) ? undefined : "Un jour entre 1 et 31");

const change = (patch: Partial<Profile>): void => {
  const now = app.state.facts.profile;
  if ((Object.keys(patch) as (keyof Profile)[]).some((k) => String(patch[k]) !== String(now[k]))) app.commit((f) => ({ ...f, profile: { ...f.profile, ...patch } }));
};

/** Ce qui sert aux calculs : l'objectif, l'épargne, le matelas, et la répartition voulue. */
export function Infos() {
  const { facts, view } = useApp();
  const { profile } = facts;
  const { today } = view.ledger;
  const [saving, setSaving] = useState(typed(profile.monthlySaving));
  const [day, setDay] = useState(profile.savingDay ? String(profile.savingDay) : "");
  const [birth, setBirth] = useState(profile.birthYear ? String(profile.birthYear) : "");
  const [fund, setFund] = useState(typed(profile.emergencyFund));
  const [expenses, setExpenses] = useState(typed(profile.monthlyExpenses));
  const [targets, setTargets] = useState<string[]>(profile.targetsChosen ? profile.targets.map((t) => typed(t) || "0") : ["", "", "", ""]);
  /* Le champ en cours : on attend qu'il soit fini pour le juger */
  const [editing, setEditing] = useState("");

  const faults = { saving: optional(saving), day: dayFault(day), birth: birthFault(birth, today), fund: optional(fund), expenses: optional(expenses) };
  const blank = targets.every((t) => !t.trim());
  const total = Math.round(targets.reduce((sum, t) => sum + amountOf(t), 0) * 100) / 100;
  const save = (): void => {
    if (app.state.phase !== "ready") return;
    setEditing("");
    change({
      ...(faults.saving ? {} : { monthlySaving: amountOf(saving) }),
      ...(faults.day ? {} : { savingDay: amountOf(day) }),
      ...(faults.birth ? {} : { birthYear: amountOf(birth) }),
      ...(faults.fund ? {} : { emergencyFund: amountOf(fund) }),
      ...(faults.expenses ? {} : { monthlyExpenses: amountOf(expenses) }),
      ...(blank ? { targets: DEFAULT_TARGETS, targetsChosen: false } : total === 100 && !targets.some(optional) ? { targets: targets.map(amountOf) as PerPillar, targetsChosen: true } : {}),
    });
  };
  const { later, now } = useAutosave(save);
  const type = (key: string, set: (text: string) => void) => (text: string): void => {
    set(text);
    setEditing(key);
    later();
  };
  const show = (key: keyof typeof faults): string | undefined => (editing !== key && faults[key]) || undefined;
  /** Le repère du chapitre où on en est. */
  const propose = (): void => {
    const { mix } = chapterOf(facts.progress.flags);
    setTargets(mix.map(String));
    change({ targets: mix, targetsChosen: true });
  };
  const goals = [...GOALS, ...(GOALS.includes(profile.goal) ? [] : [profile.goal])].sort((a, b) => a - b);
  return (
    <section className="o-bloc" onBlur={now}>
      <div className="o-tete" style={{ marginBottom: 14 }}><h2>Mes infos</h2><p className="o-doux o-petit">Enregistré tout seul</p></div>
      <div className="o-colonne">
        <div className="champ"><span className="o-petit" style={{ fontWeight: 500 }}>Objectif</span><div className="o-large-seg"><Choices label="Objectif" options={goals.map((value) => ({ value, name: goalName(value) }))} value={profile.goal} onChange={(goal) => change({ goal })} /></div></div>
        <div className="o-deux">
          <Field label="Épargne par mois, €" inputMode="decimal" value={saving} onChange={type("saving", setSaving)} placeholder="0" error={show("saving")} />
          <Field label="Jour du versement" inputMode="numeric" value={day} onChange={type("day", setDay)} placeholder="5" maxLength={2} error={show("day")} />
          <Field label="Argent de côté, €" inputMode="decimal" value={fund} onChange={type("fund", setFund)} placeholder="0" error={show("fund")} />
          <Field label="Dépenses du mois, €" inputMode="decimal" value={expenses} onChange={type("expenses", setExpenses)} placeholder="0" error={show("expenses")} />
          <Field label="Année de naissance" inputMode="numeric" value={birth} onChange={type("birth", setBirth)} placeholder="1995" maxLength={4} error={show("birth")} />
        </div>
        <div>
          <div className="o-tete" style={{ marginBottom: 8, minHeight: 32 }}>
            <h3 className="o-petit" style={{ fontWeight: 500 }}>Répartition cible</h3>
            {blank
              ? <button type="button" className="o-lien o-petit" style={{ margin: "-6px 0" }} onClick={propose}>M'en proposer une</button>
              : <span className={`num o-petit o-fort ${total === 100 ? "o-doux" : "o-perte"}`} role="status">{total === 100 ? "Total 100 %" : `Total ${quantity(total)} %, il faut 100`}</span>}
          </div>
          <div className="o-quatre">{targets.map((t, i) => <Field key={i} label={pillarName(i)} inputMode="decimal" value={t} onChange={type("targets", (text) => setTargets((all) => all.map((x, j) => (j === i ? text : x))))} placeholder="0" />)}</div>
        </div>
      </div>
    </section>
  );
}

/** Ce qui prévient sur cet appareil : les défis, et le jour du versement. */
export function Notifications() {
  const { savingDay } = useApp().facts.profile;
  const state = usePush();
  const { busy, error, run } = useAction();
  if (state === "none" && !isIos()) return null;
  return (
    <section className="o-bloc" style={{ marginTop: 18 }}>
      <div className="o-tete" style={{ marginBottom: 8 }}><h2>Notifications</h2>{state === "on" && <p className="o-doux o-petit">Actives sur cet appareil</p>}</div>
      <p className="o-doux" style={{ textWrap: "pretty" }}>Un défi reçu, accepté, gagné ou perdu. {savingDay ? `Et ton versement, le ${savingDay === 1 ? "1er" : savingDay} du mois s'il n'est pas encore noté.` : "Et ton versement du mois, si tu donnes son jour plus haut."}</p>
      <div className="o-boutons" style={{ marginTop: 14 }}>
        <NotifyOffer text={isIos() && !isInstalled() ? "D'abord, mettre l'appli sur ton écran" : "Activer"} className="o-bt o-or" />
        {state === "on" && <button type="button" className="o-bt o-pale" disabled={busy} onClick={() => void run(() => push.disable())}>Couper</button>}
        {state === "blocked" && <p>Elles sont refusées dans les réglages de ton appareil. Autorise-les là-bas, puis reviens.</p>}
      </div>
      {error && <p className="o-perte" style={{ marginTop: 10 }} role="alert">{error}</p>}
    </section>
  );
}

/** Le mot de passe, la sortie, et ce qui touche au compte. */
export function Access() {
  const { me } = useApp();
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  /* Le suivant sur cet appareil ne doit pas recevoir mes notifications */
  const leave = async (): Promise<void> => {
    await push.disable();
    await app.logout();
  };
  return (
    <section className="o-bloc" style={{ marginTop: 18 }}>
      <div className="o-tete" style={{ marginBottom: 12 }}><h2>Accès</h2><p className="o-doux o-petit">{me?.pseudo}</p></div>
      <div className="o-boutons">
        <button type="button" className="o-bt o-pale" onClick={() => nav.open({ type: "password" })}>Changer de mot de passe</button>
        {!isInstalled() && <button type="button" className="o-bt o-pale" onClick={() => nav.open({ type: "install" })}>Mettre l'appli sur ton écran</button>}
        {me?.isAdmin && <button type="button" className="o-bt o-pale" onClick={() => nav.open({ type: "admin" })}>Aider un ami</button>}
        <button type="button" className="o-bt o-pale" disabled={busy} onClick={() => (sure ? void run(leave) : setSure(true))}>{sure ? "Oui, me déconnecter" : "Me déconnecter"}</button>
        <button type="button" className="o-bt o-pale o-rouge" onClick={() => nav.open({ type: "deleteAccount" })}>Supprimer mon compte</button>
      </div>
      {sure && <p className="o-doux o-petit" style={{ marginTop: 10 }}>Tes placements restent sur cet appareil. Tu les retrouves en te reconnectant.</p>}
      {error && <p className="o-perte" style={{ marginTop: 10 }} role="alert">{error}</p>}
    </section>
  );
}

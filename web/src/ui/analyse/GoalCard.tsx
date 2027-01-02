import { useMemo, useState } from "react";
import { app, useApp } from "@/data/app";
import { eur, num } from "@/domain/format";
import { inTodaysMoney, monthsUntil, monthsUntilReal, savingFor, scenarios } from "@/domain/future";
import { baseOf } from "../islands/base";
import { nav } from "../nav";
import { Dialog } from "../parts/Dialog";
import { COLORS, LINE } from "../tool/scale";
import { goalName, myGoal, rateText, whenIs, yearIn } from "../words";
import { GoalChart } from "./GoalChart";
import { Lines, Part } from "./Lines";

/** Où ça mène, avec les placements et l'épargne d'aujourd'hui, dans les trois scénarios. */
function useRoute() {
  const { facts, view } = useApp();
  const { goal, birthYear } = facts.profile;
  const { pillars, wealth } = view.context;
  const base = useMemo(() => baseOf(facts, view), [facts, view]);
  const ways = useMemo(() => scenarios(pillars), [pillars]);
  return { goal, birthYear, wealth, base, ways, today: view.ledger.today };
}

/** Sans date en vue : ce qu'il faudrait verser pour qu'il y en ait une. */
const SOON = 30;

/** Quand l'objectif est atteint. */
export function GoalCard() {
  const { goal, birthYear, wealth, base, ways, today } = useRoute();
  const [low, middle, high] = ways.map((w) => monthsUntil(goal, base, w.rate)) as [number | null, number | null, number | null];
  const done = wealth >= goal;
  const range = high === null ? "" : low === null ? `Au plus tôt en ${yearIn(high, today)}` : yearIn(high, today) === yearIn(low, today) ? "" : `Entre ${yearIn(high, today)} et ${yearIn(low, today)}`;
  return (
    <section className="o-bloc o-c4 o-objectif">
      <h2>Objectif : {goalName(goal)}</h2>
      <p style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.2 }}>{whenIs(middle, today, birthYear)}</p>
      <div>
        <div className="o-tete o-doux num"><span>{num((wealth / goal) * 100, 1)} % du chemin</span>{!done && middle !== null && range && <span>{range}</span>}</div>
        <span className="o-jauge" role="img" aria-label={`${num((wealth / goal) * 100, 1)} % du chemin`}><i style={{ width: `${Math.min(100, (wealth / goal) * 100)}%`, background: LINE }} /></span>
      </div>
      {!done && middle === null && <p className="o-doux" style={{ textWrap: "pretty" }}>Avec {eur(savingFor(goal, base, SOON))} par mois, tu y serais en {SOON} ans.</p>}
      <div className="o-large o-pousse"><GoalChart base={base} goal={goal} ways={ways} today={today} height={250} small /></div>
      <div className="o-gestes"><button type="button" className="o-bt o-pale" onClick={() => nav.open({ type: "goal" })}>Détails</button></div>
    </section>
  );
}

/** Derrière la date : l'épargne à essayer, les trois scénarios, et ce que vaudra vraiment la somme. */
export function GoalDetail({ onClose }: { onClose: () => void }) {
  const { goal, birthYear, wealth, base, ways, today } = useRoute();
  const [tried, setTried] = useState<number | null>(null);
  const saving = tried ?? base.saving;
  const route = useMemo(() => ({ ...base, saving }), [base, saving]);
  const months = monthsUntil(goal, route);
  const real = monthsUntilReal(goal, route);
  const done = wealth >= goal;
  /* Le curseur ne change rien dans tes infos sans le demander */
  const keep = (): void => {
    app.commit((f) => ({ ...f, profile: { ...f.profile, monthlySaving: saving } }));
    app.setMeta({ savingChecked: true });
    setTried(null);
    nav.say("Épargne enregistrée");
  };
  return (
    <Dialog roomy title={`Objectif : ${goalName(goal)}`} onClose={onClose}>
      <div>
        <p style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.2 }} aria-live="polite">{whenIs(months, today, birthYear)}</p>
        <label htmlFor="essai-epargne" className="o-tete" style={{ marginTop: 12 }}><span>En versant chaque mois</span><b className="num" style={{ fontSize: 18 }}>{eur(saving)}</b></label>
        <input id="essai-epargne" type="range" min={0} max={Math.max(3000, Math.ceil((base.saving * 2) / 50) * 50)} step={50} value={saving} onChange={(e) => setTried(Number(e.target.value))} />
        {tried !== null && tried !== base.saving && <button type="button" className="o-lien" onClick={keep}>Garder {eur(tried)} par mois</button>}
      </div>
      {!done && (
        <div>
          <GoalChart base={route} goal={goal} ways={ways} today={today} height={200} />
          <div className="o-legende o-doux">
            <span><i style={{ background: LINE }} aria-hidden="true" />Moyen, entre prudent et bon</span>
            <span><i style={{ background: COLORS[3] }} aria-hidden="true" />Ce que tu verses</span>
            <span><i className="o-tirets" aria-hidden="true" />Objectif</span>
          </div>
        </div>
      )}
      {!done && <Part title="Trois scénarios"><Lines lines={[...ways].reverse().map((w) => ({ name: `${w.name}, ${rateText(w.rate)} par an`, value: whenIs(monthsUntil(goal, route, w.rate), today, birthYear) }))} /></Part>}
      {!done && months !== null && (
        <Part title="Avec la hausse des prix">
          <Lines lines={[{ name: `${myGoal(goal)}, en ${yearIn(months, today)}, vaudra`, value: `${eur(Math.round(inTodaysMoney(goal, months) / 1000) * 1000)} d'aujourd'hui` }, { name: `L'équivalent de ${goalName(goal)} d'aujourd'hui`, value: whenIs(real, today, birthYear) }]} />
        </Part>
      )}
    </Dialog>
  );
}

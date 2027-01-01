import { useMemo, useState } from "react";
import { app, useApp } from "@/data/app";
import { pathTo } from "@/domain/analysis";
import { eur, num } from "@/domain/format";
import { BASE_RATE } from "@/domain/future";
import { nav } from "../nav";
import { COLORS, labels, LINE, place, scale, shift, trace } from "../tool/scale";
import { goalName } from "../words";

const RATE = BASE_RATE * 100;
const DASHED = { stroke: "#c9b694", strokeWidth: 1.5, strokeDasharray: "6 4" };

/** Quand l'objectif est atteint. Les deux curseurs sont un essai : rien ne change dans tes infos sans le demander. */
export function GoalCard() {
  const { facts, view } = useApp();
  const { goal, monthlySaving, birthYear, emergencyFund } = facts.profile;
  const { wealth } = view.context;
  const [tried, setTried] = useState<number | null>(null);
  const [rate, setRate] = useState(RATE);
  const saving = tried ?? monthlySaving;
  const today = view.ledger.today;
  const year = Number(today.slice(0, 4));

  const { months, grown, saved, s } = useMemo(() => {
    /* L'argent de côté compte, mais on ne lui suppose aucun rendement */
    const path = pathTo(goal - emergencyFund, wealth - emergencyFund, saving, rate / 100);
    const [up, flat] = [path.grown, path.saved].map((list) => list!.map((v) => v + emergencyFund)) as [number[], number[]];
    return { months: path.months, grown: up, saved: flat, s: scale(0, Math.max(goal, path.months === null ? 0 : up.at(-1)!) * 1.02) };
  }, [goal, emergencyFund, wealth, saving, rate]);
  const last = grown.length - 1;
  const names = labels(s.marks);
  const line = (list: number[]): string => trace(list.map((v, i) => [(i / last) * 1000, Math.max(0, place(s, v)) * 3]));
  const arrival = months === null ? 0 : year + Math.floor((Number(today.slice(5, 7)) - 1 + months) / 12);
  const when = wealth >= goal ? "C'est fait" : months === null ? "Pas à ce rythme" : months < 24 ? `Dans ${Math.max(1, months)} mois` : `En ${arrival}${birthYear ? `, à ${arrival - birthYear} ans` : ""}`;
  const keep = (): void => {
    app.commit((f) => ({ ...f, profile: { ...f.profile, monthlySaving: saving } }));
    app.setMeta({ savingChecked: true });
    setTried(null);
    nav.say("Épargne enregistrée");
  };
  return (
    <section className="o-bloc o-c12">
      <div style={{ display: "flex", flexWrap: "wrap", gap: "24px 44px", alignItems: "center" }}>
        <div style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <h2>Objectif : {goalName(goal)}</h2>
            <p style={{ fontSize: 34, fontWeight: 600, lineHeight: 1.2, marginTop: 6 }}>{when}</p>
            <p className="o-doux">Tu en es à {num((wealth / goal) * 100, 1)} %{emergencyFund > 0 && `, argent de côté compris (${eur(emergencyFund)})`}.</p>
          </div>
          <div>
            <label htmlFor="essai-epargne" className="o-tete" style={{ fontWeight: 500, fontSize: 14 }}><span>Épargne par mois</span><b className="num">{eur(saving)}</b></label>
            <input id="essai-epargne" type="range" min={0} max={Math.max(2500, Math.ceil(monthlySaving / 50) * 50)} step={50} value={saving} onChange={(e) => setTried(Number(e.target.value))} />
            {tried !== null && tried !== monthlySaving && <button type="button" className="o-lien" onClick={keep}>Garder {eur(tried)} par mois</button>}
          </div>
          <div>
            <label htmlFor="essai-rendement" className="o-tete" style={{ fontWeight: 500, fontSize: 14 }}><span>Rendement par an</span><b className="num">{num(rate, rate % 1 ? 1 : 0)} %</b></label>
            <input id="essai-rendement" type="range" min={0} max={10} step={0.5} value={rate} onChange={(e) => setRate(Number(e.target.value))} />
          </div>
        </div>
        <div className="o-trace" style={{ flex: "2.4 1 520px" }}>
          <div className="o-axe num" style={{ height: 230 }}>{s.marks.map((m, i) => <i key={m} style={{ right: 0, top: `${place(s, m)}%`, transform: "translateY(-50%)" }}>{names[i]}</i>)}</div>
          <div className="o-dessin">
            <svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label={`Projection jusqu'en ${year + last}, objectif ${goalName(goal)}`} fill="none">
              <path d={s.marks.map((m) => `M0 ${(place(s, m) * 3).toFixed(1)}H1000`).join("")} stroke="#33261a" />
              <path d={`M0 ${(place(s, goal) * 3).toFixed(1)}H1000`} {...DASHED} />
              <path d={line(saved)} stroke={COLORS[3]} strokeWidth={2} />
              <path d={line(grown)} stroke={LINE} strokeWidth={2} />
            </svg>
          </div>
          <span />
          <div className="o-axe num" style={{ height: 24, marginTop: 7 }}>
            {[0, 1, 2, 3, 4].map((k) => {
              const i = Math.round((k / 4) * last);
              const x = (i / last) * 100;
              return <i key={k} className={k % 2 ? "o-un" : undefined} style={{ left: `${x}%`, transform: shift(x) }}>{year + i}</i>;
            })}
          </div>
          <span />
          <div className="o-legende o-doux">
            <span><i style={{ background: LINE }} aria-hidden="true" />Avec rendement</span>
            <span><i style={{ background: COLORS[3] }} aria-hidden="true" />Épargne seule</span>
            <span><i className="o-tirets" aria-hidden="true" />Objectif</span>
          </div>
        </div>
      </div>
    </section>
  );
}

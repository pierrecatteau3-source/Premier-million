import { useApp } from "@/data/app";
import { risk, STORM_DROP, sum, weights } from "@/domain/analysis";
import { chapterOf } from "@/domain/chapters";
import { eur } from "@/domain/format";
import type { Ledger } from "@/domain/valuation";
import { nav } from "../nav";
import { riskMark, riskSays } from "../pio";
import { DOWN, LINE, UP } from "../tool/scale";
import { pillarName } from "../words";

const points = (n: number): string => `${Math.round(n)} points`;

function List({ title, lines }: { title: string; lines: [name: string, value: string][] }) {
  return (
    <div>
      <h3 className="o-doux" style={{ fontSize: 14, fontWeight: 500, marginBottom: 4 }}>{title}</h3>
      {lines.map(([name, value]) => <div key={name} className="o-ligne" style={{ padding: "9px 0" }}><span>{name}</span><span className="num o-nw o-fort">{value}</span></div>)}
    </div>
  );
}

/** La note de risque, d'où elle vient, et ce que coûterait une chute de tout en même temps. */
export function RiskCard({ ledger }: { ledger: Ledger }) {
  const { facts, view } = useApp();
  const pillars = ledger.pillars();
  const { score, volatility, concentration, illiquidity } = risk(weights(pillars));
  const { n, levels: [medium, high] } = chapterOf(facts.progress.flags);
  const level = score < medium ? "faible" : score < high ? "moyen" : "élevé";
  const mark = riskMark(facts);
  const falls = pillars.map((v, i) => v * STORM_DROP[i]!);
  const left = sum(pillars) - sum(falls);
  /* Équilibrer se fait sur l'ensemble, pas sur une seule catégorie */
  const whole = ledger === view.ledger && sum(pillars) > 0;
  return (
    <section className="o-bloc o-c6">
      <div className="o-tete"><h2>Risque</h2><p className="num o-fort" style={{ fontSize: 19 }}>{score} sur 100, {level}</p></div>
      <div role="img" aria-label={`Risque ${score} sur 100, ${level}`} className="o-jauge" style={{ height: 10, margin: whole ? "14px 0 12px" : "14px 0 18px" }}><i style={{ width: `${score}%`, background: score < medium ? UP : score < high ? LINE : DOWN }} />{whole && <i className="o-cible" style={{ left: `${mark}%` }} />}</div>
      {whole && <p className="o-doux" style={{ marginBottom: 18, textWrap: "pretty" }}>Repère du chapitre {n} : {mark}. {riskSays(facts, pillars)}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: "20px 30px" }}>
        <List title="D'où il vient" lines={[["Des prix qui bougent", points(volatility)], ["Trop au même endroit", points(concentration)], ["De l'argent bloqué", points(illiquidity)]]} />
        <List title="Si tout chute d'un coup" lines={[...falls.flatMap((fall, i): [string, string][] => (fall > 0.5 ? [[`${pillarName(i)} −${Math.round(STORM_DROP[i]! * 100)} %`, `−${eur(fall)}`]] : [])), ["Il te resterait", eur(left)]]} />
      </div>
      {whole && <button type="button" className="o-bt o-pale" style={{ marginTop: 18 }} onClick={() => nav.open({ type: "actions" })}>Comment équilibrer ?</button>}
    </section>
  );
}

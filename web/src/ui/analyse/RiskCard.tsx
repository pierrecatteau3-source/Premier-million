import { useApp } from "@/data/app";
import { risk, STORM_DROP, sum, weights } from "@/domain/analysis";
import { eur } from "@/domain/format";
import type { Ledger } from "@/domain/valuation";
import { nav } from "../nav";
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
  const { view } = useApp();
  const pillars = ledger.pillars();
  const { score, volatility, concentration, illiquidity } = risk(weights(pillars));
  const level = score < 35 ? "faible" : score < 60 ? "moyen" : "élevé";
  const falls = pillars.map((v, i) => v * STORM_DROP[i]!);
  const left = sum(pillars) - sum(falls);
  /* Équilibrer se fait sur l'ensemble, pas sur une seule catégorie */
  const whole = ledger === view.ledger && sum(pillars) > 0;
  return (
    <section className="o-bloc o-c6">
      <div className="o-tete"><h2>Risque</h2><p className="num o-fort" style={{ fontSize: 19 }}>{score} sur 100, {level}</p></div>
      <div role="img" aria-label={`Risque ${score} sur 100, ${level}`} style={{ height: 10, borderRadius: 5, background: "#2e2216", margin: "14px 0 18px" }}><div style={{ width: `${score}%`, height: "100%", borderRadius: 5, background: score < 35 ? UP : score < 60 ? LINE : DOWN }} /></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: "20px 30px" }}>
        <List title="D'où il vient" lines={[["Des prix qui bougent", points(volatility)], ["Trop au même endroit", points(concentration)], ["De l'argent bloqué", points(illiquidity)]]} />
        <List title="Si tout chute d'un coup" lines={[...falls.flatMap((fall, i): [string, string][] => (fall > 0.5 ? [[`${pillarName(i)} −${Math.round(STORM_DROP[i]! * 100)} %`, `−${eur(fall)}`]] : [])), ["Il te resterait", eur(left)]]} />
      </div>
      {whole && <button type="button" className="o-bt o-pale" style={{ marginTop: 18 }} onClick={() => nav.open({ type: "actions" })}>Comment équilibrer ?</button>}
    </section>
  );
}

import { signed } from "@/domain/format";
import { useNav } from "../nav";
import { periodOf } from "../periods";
import { DOWN, tone, UP } from "../tool/scale";
import type { Row } from "./HoldingsCard";

/** Ce que chaque placement a fait gagner ou perdre sur la période, du meilleur au pire. */
export function WinnersCard({ rows }: { rows: Row[] }) {
  const { period } = useNav();
  const list = rows.map((r) => ({ id: r.asset.id, name: r.name, gain: r.lately?.gain ?? 0, held: r.value > 0 })).filter((r) => r.held || Math.abs(r.gain) >= 0.5).sort((a, b) => b.gain - a.gain);
  const low = Math.min(0, ...list.map((r) => r.gain));
  const width = Math.max(0, ...list.map((r) => r.gain)) - low || 1;
  const zero = (-low / width) * 100;
  return (
    <section className="o-bloc o-c4">
      <h2>Qui gagne, qui perd</h2>
      <p className="o-doux o-petit" style={{ marginBottom: 12 }}>En euros, {periodOf(period).text}</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
        {list.map((r) => {
          const size = (Math.abs(r.gain) / width) * 100;
          const lost = r.gain < 0;
          return (
            <div key={r.id}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><span className="o-coupe">{r.name}</span><span className={`num o-nw o-fort ${tone(r.gain)}`}>{signed(r.gain)}</span></div>
              <div className="o-barre" aria-hidden="true">
                <i style={{ left: `${lost ? zero - size : zero}%`, width: `${size}%`, background: lost ? DOWN : UP, borderRadius: lost ? "4px 0 0 4px" : "0 4px 4px 0" }} />
                <i className="o-zero" style={{ left: `${zero}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

import { useEffect, useMemo, useState } from "react";
import { app } from "@/data/app";
import { againstWorld, comparable, years } from "@/domain/detail";
import { result, yearlyReturn } from "@/domain/evolution";
import { eur, percent, signed } from "@/domain/format";
import type { Ledger } from "@/domain/valuation";
import { Chart } from "../Chart";
import { useNav } from "../nav";
import { Dialog } from "../parts/Dialog";
import { periodOf } from "../periods";
import { COLORS, LINE, tone } from "../tool/scale";
import { Lines, Part } from "./Lines";
import { Months } from "./Months";
import { useShown } from "./shown";

const NAMES: [string, string] = ["à toi", "dans le fonds monde"];
const perYear = (rate: number | null): string => (rate === null ? "" : `, ${percent(rate)} par an`);

/** « Et si tu avais tout mis dans un fonds monde ? » : tes versements, aux mêmes dates. */
function World({ ledger }: { ledger: Ledger }) {
  const since = useMemo(() => comparable(ledger)?.firstDate ?? null, [ledger]);
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (since) void app.compareSince(since).finally(() => setAsked(true));
  }, [since]);
  const versus = useMemo(() => againstWorld(ledger, Date.now()), [ledger]);
  if (!since || (!versus && asked)) return null;
  if (!versus) return <Part title="Et si tu avais tout mis dans un fonds monde ?"><p className="o-doux" role="status">Je vais chercher son cours…</p></Part>;
  const { mine, world, points } = versus;
  const ahead = mine.gain - world.gain;
  return (
    <Part title="Et si tu avais tout mis dans un fonds monde ?">
      <p className="num" style={{ fontSize: 20, fontWeight: 600, lineHeight: 1.3 }}>{Math.round(ahead) === 0 ? "Tu en serais au même point" : ahead > 0 ? <>Tu as gagné <span className="o-gain">{eur(ahead)}</span> de plus</> : <>Tu aurais gagné <span className="o-perte">{eur(-ahead)}</span> de plus</>}</p>
      <div className="o-courbe"><Chart plain points={points} hourly={false} label="Tes placements face au fonds monde" names={NAMES} format={eur} color={LINE} baseColor={COLORS[3]} /></div>
      <div className="o-legende o-doux">
        <span><i style={{ background: LINE }} aria-hidden="true" />Toi</span>
        <span><i className="o-tirets" style={{ borderColor: COLORS[3] }} aria-hidden="true" />Fonds monde</span>
      </div>
      <Lines lines={[{ name: "Tes placements cotés", value: `${signed(mine.gain)}${perYear(mine.yearly)}`, tone: tone(mine.gain) }, { name: "Le fonds monde", value: `${signed(world.gain)}${perYear(world.yearly)}`, tone: tone(world.gain) }]} />
    </Part>
  );
}

/** Derrière la courbe : d'où vient la période, le fonds monde, et l'histoire année par année et mois par mois. */
export function CurveDetail({ onClose }: { onClose: () => void }) {
  const { period } = useNav();
  const { ledger, name } = useShown();
  const now = useMemo(() => result(ledger, period, Date.now()), [ledger, period]);
  const yearly = useMemo(() => yearlyReturn(ledger), [ledger]);
  const { list, undated } = useMemo(() => years(ledger), [ledger]);
  const { said } = periodOf(period);
  const blind = ledger.assets.every((a) => a.costUnknown);
  return (
    <Dialog roomy title={name || "Ta courbe"} onClose={onClose}>
      {now && (
        <Part title={period === "all" ? said : `Sur ${said}`}>
          <Lines lines={[
            { name: "Versé", value: period === "all" && blind ? "—" : signed(now.put) },
            { name: "Revenus reçus", value: eur(now.income) },
            { name: "Frais", value: eur(now.fees) },
            { name: "Par an, depuis le début", value: yearly !== null ? percent(yearly) : ledger.assets.every((a) => a.costUnknown || a.dateUnknown) ? "—" : "Trop tôt", ...(yearly === null ? {} : { tone: tone(yearly) }) },
          ]} />
        </Part>
      )}
      <World ledger={ledger} />
      {list.length > 0 && (
        <Part title="Année par année">
          <table className="o-table o-annees">
            <thead><tr><th scope="col">Année</th><th scope="col">Versé</th><th scope="col">Revenus</th><th scope="col">Gagné</th></tr></thead>
            <tbody>
              {list.map((y) => (
                <tr key={y.year}>
                  <th scope="row" className="o-fort">{y.year}</th>
                  <td>{eur(y.put)}</td>
                  <td>{eur(y.income)}</td>
                  <td><span className={`o-fort ${tone(y.gain)}`}>{signed(y.gain)}</span>{y.ratio !== null && <span className="o-doux o-prix">{percent(y.ratio)}</span>}</td>
                </tr>
              ))}
              {Math.round(undated) !== 0 && <tr><th scope="row" className="o-doux" colSpan={3}>Sans date d'achat</th><td><span className={`o-fort ${tone(undated)}`}>{signed(undated)}</span></td></tr>}
            </tbody>
          </table>
        </Part>
      )}
      <Months ledger={ledger} />
    </Dialog>
  );
}

import { useId, useMemo } from "react";
import { grow, monthsUntil, yearly, type Base, type Scenario } from "@/domain/future";
import { COLORS, labels, LINE, place, scale, shift, trace } from "../tool/scale";
import { goalName } from "../words";

type Props = { base: Base; goal: number; ways: [Scenario, Scenario, Scenario]; today: string; height: number; small?: boolean };

const DASHED = { stroke: "#c9b694", strokeWidth: 1.5, strokeDasharray: "6 4" };
/** Sans date en vue, on regarde quand même quarante ans devant. */
const FAR = 40;

/** La route vers l'objectif : le scénario moyen, entre le prudent et le bon, et ce que donnerait l'épargne seule. */
export function GoalChart({ base, goal, ways, today, height, small = false }: Props) {
  const id = useId();
  const year = Number(today.slice(0, 4));
  const { last, low, middle, high, flat, s } = useMemo(() => {
    const months = monthsUntil(goal, base);
    const years = months === null ? FAR : Math.max(5, Math.ceil((months * 1.15) / 12) + 1);
    const [a, b, c] = ways.map((w) => yearly(base, years, w.rate)) as [number[], number[], number[]];
    return { last: years, low: a, middle: b, high: c, flat: yearly(base, years, 0), s: scale(0, months === null ? Math.max(goal, grow(base, years)) : goal * 1.12) };
  }, [base, goal, ways]);
  const names = labels(s.marks);
  const points = (list: number[]): [number, number][] => list.map((v, i) => [(i / last) * 1000, place(s, v) * 3]);
  const band = `${trace(points(high))}${trace(points(low).reverse()).replace("M", "L")}Z`;
  return (
    <div className="o-trace">
      <div className="o-axe num" style={{ height }}>{s.marks.map((m, i) => (small && i % 2 ? null : <i key={m} style={{ right: 0, top: `${place(s, m)}%`, transform: "translateY(-50%)" }}>{names[i]}</i>))}</div>
      <div className="o-dessin">
        <svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label={`Projection jusqu'en ${year + last}, objectif ${goalName(goal)}`} fill="none">
          <clipPath id={id}><path d="M0 0H1000V300H0Z" /></clipPath>
          <path d={s.marks.map((m) => `M0 ${(place(s, m) * 3).toFixed(1)}H1000`).join("")} stroke="#33261a" />
          <g clipPath={`url(#${id})`}>
            <path d={band} fill={LINE} fillOpacity=".16" />
            {!small && <path d={trace(points(flat))} stroke={COLORS[3]} strokeWidth={2} />}
            <path d={trace(points(middle))} stroke={LINE} strokeWidth={2.5} />
          </g>
          <path d={`M0 ${(place(s, goal) * 3).toFixed(1)}H1000`} {...DASHED} />
        </svg>
      </div>
      <span />
      <div className="o-axe num" style={{ height: 24, marginTop: 7 }}>
        {(small ? [0, 2, 4] : [0, 1, 2, 3, 4]).map((k) => {
          const i = Math.round((k / 4) * last);
          const x = (i / last) * 100;
          return <i key={k} className={k % 2 ? "o-un" : undefined} style={{ left: `${x}%`, transform: shift(x) }}>{year + i}</i>;
        })}
      </div>
    </div>
  );
}

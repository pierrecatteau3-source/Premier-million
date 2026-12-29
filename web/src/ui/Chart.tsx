import { useMemo, useState, type PointerEvent } from "react";
import { longDate, shortMonth } from "@/domain/dates";
import { eur } from "@/domain/format";
import type { CurvePoint } from "@/domain/valuation";

type Props = { points: CurvePoint[]; label: string };

/** Un haut d'échelle rond, juste au-dessus du plus haut point. */
function ceiling(max: number): number {
  if (max <= 0) return 100;
  const power = 10 ** Math.floor(Math.log10(max));
  return ([1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((k) => k * power >= max * 1.02) ?? 10) * power;
}

/** La valeur et ce qui a été versé. Le doigt ou la souris lit un jour. */
export function Chart({ points, label }: Props) {
  const [at, setAt] = useState<number | null>(null);
  const n = points.length - 1;
  const top = useMemo(() => ceiling(Math.max(...points.map((p) => Math.max(p.value, p.invested)))), [points]);
  const y = (v: number): number => 300 * (1 - Math.max(0, v) / top);
  const line = (key: "value" | "invested"): string => points.map((p, i) => `${i ? "L" : "M"}${((i / n) * 1000).toFixed(1)} ${y(p[key]).toFixed(1)}`).join("");
  const values = line("value");
  const ticks = useMemo(() => {
    const starts = points.map((p, i) => ({ i, month: p.date.slice(0, 7) })).filter((p, i, all) => i > 0 && p.month !== all[i - 1]!.month);
    const every = Math.max(1, Math.ceil(starts.length / 5));
    return starts.filter((_, i) => i % every === 0).filter((t) => t.i / n > 0.04 && t.i / n < 0.97);
  }, [points, n]);

  const read = (e: PointerEvent<HTMLDivElement>): void => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(n, Math.round(((e.clientX - box.left) / box.width) * n))));
  };
  const point = at === null ? null : points[Math.min(at, n)]!;
  const left = at === null ? 0 : (Math.min(at, n) / n) * 100;
  const long = points[n]!.date.slice(0, 4) !== points[0]!.date.slice(0, 4);
  return (
    <div className="graphe" onPointerMove={read} onPointerDown={read} onPointerLeave={() => setAt(null)}>
      <svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label={label}>
        <path d="M0 0H1000M0 150H1000M0 300H1000" fill="none" stroke="#3a2a19" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <path d={`${values}L1000 300L0 300Z`} fill="#f2c75c" fillOpacity=".14" />
        <path d={line("invested")} fill="none" stroke="#a08a66" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <path d={values} fill="none" stroke="#f2c75c" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {[top, top / 2, 0].map((v, i) => <span key={i} className="grad num" style={{ top: `${i * 50}%` }}>{eur(v)}</span>)}
      {ticks.map((t) => <span key={t.month} className="date" style={{ left: `${(t.i / n) * 100}%` }}>{shortMonth(t.month)}{long ? ` ${t.month.slice(0, 4)}` : ""}</span>)}
      {point && (
        <>
          <div className="fil" style={{ left: `${left}%`, opacity: 1 }} />
          <div className="point" style={{ left: `${left}%`, top: `${(y(point.value) / 300) * 100}%`, opacity: 1 }} />
          <div className="info" style={{ left: `${left}%`, top: 8, opacity: 1, transform: left > 50 ? "translateX(calc(-100% - 16px))" : "translateX(16px)" }}>
            <strong>{longDate(point.date)}</strong>
            <span className="num">Valeur : {eur(point.value)}</span>
            <span className="num">Versé : {eur(point.invested)}</span>
          </div>
        </>
      )}
    </div>
  );
}

import { useId, useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { longDate } from "@/domain/dates";
import type { Point } from "@/domain/evolution";
import { signed } from "@/domain/format";
import { axis, timeTicks } from "./axis";
import { labels } from "./tool/scale";
import { dayAndHour } from "./words";

type Props = {
  points: Point[];
  hourly: boolean;
  label: string;
  /** Ce que montrent la courbe et son repère */
  names: [value: string, base: string];
  format: (n: number) => string;
  /** Ajoute au jour lu ce qu'il a gagné depuis le départ */
  gains?: boolean;
  marks?: { id: string; at: number; value: number; type: "buy" | "sell" }[];
  color?: string;
  /** La couleur du repère, quand il raconte aussi une histoire. null : pas de repère */
  baseColor?: string | null;
  /** L'écran Analyse : une seule teinte, des repères courts */
  plain?: boolean;
};

export const GOLD = "#f2c75c";

/** La place d'un montant, en largeurs de chiffre. Les espaces et la virgule en prennent la moitié. */
const widthOf = (label: string): number => [...label].reduce((sum, c) => sum + (/[\s,]/.test(c) ? 0.5 : 1), 0);

/** Une courbe et son repère. Entre les deux, vert quand tu gagnes, rouge quand tu perds. Le doigt, la souris ou les flèches lisent un point. */
export function Chart({ points, hourly, label, names, format, gains = false, marks = [], color = GOLD, baseColor = "#b39c76", plain = false }: Props) {
  const [at, setAt] = useState<number | null>(null);
  const id = useId();
  const n = points.length - 1;
  const [from, to] = [points[0]!.at, points[n]!.at];
  const drawn = useMemo(() => {
    const values = [...points.flatMap((p) => [p.value, p.base]), ...marks.map((m) => m.value)];
    const { low, high, marks: rounds } = axis(Math.min(...values), Math.max(...values));
    const short = labels(rounds.map((g) => g.value));
    const grads = plain && rounds.every((g) => Number.isInteger(g.value)) ? rounds.map((g, i) => ({ ...g, label: short[i]! })) : rounds;
    const x = (time: number): number => ((time - from) / (to - from)) * 1000;
    const y = (v: number): number => 300 * (1 - (Math.max(low, v) - low) / (high - low));
    const line = (key: "value" | "base"): string => points.map((p, i) => `${i ? "L" : "M"}${x(p.at).toFixed(1)} ${y(p[key]).toFixed(1)}`).join("");
    return { x, y, value: line("value"), base: line("base"), grads, ticks: timeTicks(from, to) };
  }, [points, marks, from, to, plain]);
  const { x, y } = drawn;

  const read = (e: PointerEvent<HTMLDivElement>): void => {
    const box = e.currentTarget.getBoundingClientRect();
    const time = from + ((e.clientX - box.left) / box.width) * (to - from);
    let near = 0;
    for (let i = 1; i <= n; i++) if (Math.abs(points[i]!.at - time) < Math.abs(points[near]!.at - time)) near = i;
    setAt(near);
  };
  const move = (e: KeyboardEvent): void => {
    const step = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(n, (at ?? n) + step)));
  };
  const point = at === null ? null : points[Math.min(at, n)]!;
  const left = point ? x(point.at) / 10 : 0;
  const when = (p: Point): string => (hourly ? dayAndHour(p.at) : longDate(p.date));
  return (
    <div className="graphe" style={{ "--col": `${Math.max(...drawn.grads.map((g) => widthOf(g.label)))}ch` } as CSSProperties} tabIndex={0} role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={n} aria-valuenow={at ?? n} aria-valuetext={`${when(point ?? points[n]!)} : ${format((point ?? points[n]!).value)}`} onPointerMove={read} onPointerDown={read} onPointerLeave={() => setAt(null)} onKeyDown={move} onBlur={() => setAt(null)}>
      <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <clipPath id={`${id}-haut`}><path d={`${drawn.base}L1000 -20L0 -20Z`} /></clipPath>
          <clipPath id={`${id}-bas`}><path d={`${drawn.base}L1000 320L0 320Z`} /></clipPath>
        </defs>
        <path d={drawn.grads.map((g) => `M0 ${y(g.value).toFixed(1)}H1000`).join("")} fill="none" stroke="#3a2a19" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        {plain ? <path d={`${drawn.value}L1000 300L0 300Z`} fill={color} fillOpacity=".1" /> : (
          <>
            <path d={`${drawn.value}L1000 320L0 320Z`} fill="#9ccf72" fillOpacity=".2" clipPath={`url(#${id}-haut)`} />
            <path d={`${drawn.value}L1000 -20L0 -20Z`} fill="#ff7a5c" fillOpacity=".24" clipPath={`url(#${id}-bas)`} />
          </>
        )}
        {baseColor && <path d={drawn.base} fill="none" stroke={baseColor} strokeWidth="2" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />}
        <path d={drawn.value} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {drawn.grads.map((g) => <span key={g.value} className="grad num" style={{ top: `${y(g.value) / 3}%` }}>{g.label}</span>)}
      {drawn.ticks.map((t) => <span key={t.at} className="date" style={{ left: `${x(t.at) / 10}%` }}>{t.label}</span>)}
      {marks.map((m) => <i key={m.id} className={`marque-ordre${m.type === "sell" ? " vente" : ""}`} style={{ left: `${x(m.at) / 10}%`, top: `${y(m.value) / 3}%` }} />)}
      {point && (
        <>
          <div className="fil" style={{ left: `${left}%`, opacity: 1 }} />
          <div className="point" style={{ background: color, left: `${left}%`, top: `${y(point.value) / 3}%`, opacity: 1 }} />
          {plain ? (
            <div className="o-lecture num" style={{ left: `${left}%`, transform: `translateX(${left > 60 ? "calc(-100% - 12px)" : "12px"})` }}>
              <b>{format(point.value)}</b>
              <span className={point.gain <= -0.5 ? "o-perte" : "o-gain"}>{signed(point.gain)}</span>
              <span className="o-doux">{when(point)}</span>
            </div>
          ) : (
            <div className="info" style={{ left: `${left}%`, top: 8, opacity: 1, transform: left > 50 ? "translateX(calc(-100% - 16px))" : "translateX(16px)" }}>
              <span className="doux">{when(point)}</span>
              <span><strong className="num">{format(point.value)}</strong> {names[0]}</span>
              <span><strong className="num">{format(point.base)}</strong> {names[1]}</span>
              {gains && <span><strong className={`num ${point.gain <= -0.5 ? "rouge" : "vert"}`}>{signed(point.gain)}</strong> depuis le départ</span>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

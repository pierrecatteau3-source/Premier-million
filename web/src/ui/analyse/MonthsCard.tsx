import { useMemo, useState } from "react";
import { addMonths, monthOf, monthYear } from "@/domain/dates";
import { eur, signed } from "@/domain/format";
import type { Ledger } from "@/domain/valuation";
import { Choices } from "../parts/Choices";
import { COLORS, DOWN, labels, place, scale, UP } from "../tool/scale";

const LETTERS = "JFMAMJJASOND";
const READINGS = [{ value: "gain" as const, name: "Gains" }, { value: "net" as const, name: "Versements" }];

/** Les douze derniers mois : ce que chacun a rapporté, ou ce que tu y as versé. */
export function MonthsCard({ ledger, wide }: { ledger: Ledger; wide: string }) {
  const [reading, setReading] = useState<"gain" | "net">("gain");
  const [read, setRead] = useState<number | null>(null);
  const { months, known } = useMemo(() => {
    const lived = new Map(ledger.months().map((m) => [m.month, m]));
    const now = monthOf(ledger.today);
    const all = Array.from({ length: 12 }, (_, i) => addMonths(now, i - 11)).map((month) => ({ month, gain: lived.get(month)?.gain ?? 0, net: lived.get(month)?.net ?? 0 }));
    return { months: all, known: Math.max(1, Math.min(12, lived.size)) };
  }, [ledger]);
  const values = months.map((m) => m[reading]);
  const s = scale(Math.min(0, ...values), Math.max(1, ...values), 3);
  const names = labels(s.marks);
  const show = reading === "gain" ? signed : eur;
  const picked = read === null ? null : months[read]!;
  const title = picked ? `${monthYear(picked.month)[0]!.toUpperCase()}${monthYear(picked.month).slice(1)} : ${show(picked[reading])}` : `En moyenne ${show(values.reduce((a, b) => a + b, 0) / known)} par mois${known === 12 ? ", sur 12 mois" : ""}`;
  return (
    <section className={`o-bloc ${wide}`}>
      <div className="o-tete">
        <div><h2>Mois par mois</h2><p className="o-doux o-petit num">{title}</p></div>
        <Choices label="Montrer" options={READINGS} value={reading} onChange={setReading} />
      </div>
      <div className="o-trace" style={{ marginTop: 22 }}>
        <div className="o-axe num" style={{ height: 200 }}>{s.marks.map((m, i) => <i key={m} style={{ right: 0, top: `${place(s, m)}%`, transform: "translateY(-50%)" }}>{names[i]}</i>)}</div>
        <div style={{ position: "relative", height: 200 }}>
          <div className="o-grands-traits" aria-hidden="true">{s.marks.map((m) => <i key={m} style={{ top: `${place(s, m)}%`, background: m === 0 ? "#8d7650" : "#33261a" }} />)}</div>
          <div className="o-mois" onPointerLeave={() => setRead(null)}>
            {months.map((m, i) => {
              const value = m[reading];
              const [zero, end] = [place(s, 0), place(s, value)];
              return (
                <button key={m.month} type="button" aria-label={`${monthYear(m.month)} : ${show(value)}`} onPointerEnter={() => setRead(i)} onFocus={() => setRead(i)} onBlur={() => setRead(null)} onClick={() => setRead(i)}>
                  <i style={{ top: `${Math.min(zero, end)}%`, height: `${Math.abs(end - zero)}%`, background: value < 0 ? DOWN : reading === "net" ? COLORS[0] : UP, borderRadius: value < 0 ? "0 0 4px 4px" : "4px 4px 0 0" }} />
                </button>
              );
            })}
          </div>
        </div>
        <span />
        <div className="o-lettres" aria-hidden="true">{months.map((m) => <span key={m.month}>{LETTERS[Number(m.month.slice(5)) - 1]}</span>)}</div>
      </div>
    </section>
  );
}

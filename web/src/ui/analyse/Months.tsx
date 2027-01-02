import { useMemo, useState } from "react";
import { addMonths, daysBetween, monthOf, monthYear } from "@/domain/dates";
import { result } from "@/domain/evolution";
import { eur, signed } from "@/domain/format";
import type { Ledger } from "@/domain/valuation";
import { Choices } from "../parts/Choices";
import { COLORS, DOWN, labels, place, scale, UP } from "../tool/scale";

const LETTERS = "JFMAMJJASOND";
const READINGS = [{ value: "gain" as const, name: "Gains" }, { value: "net" as const, name: "Versements" }];

/** Les douze derniers mois : ce que chacun a rapporté, ou ce que tu y as versé. */
export function Months({ ledger }: { ledger: Ledger }) {
  const [reading, setReading] = useState<"gain" | "net">("gain");
  /* Un toucher garde le mois, un autre le lâche. La souris le montre seulement en passant */
  const [kept, setKept] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const { months, average } = useMemo(() => {
    const lived = new Map(ledger.months().map((m) => [m.month, m]));
    const now = monthOf(ledger.today);
    const all = Array.from({ length: 12 }, (_, i) => addMonths(now, i - 11)).map((month) => ({ month, gain: lived.get(month)?.gain ?? 0, net: lived.get(month)?.net ?? 0 }));
    /* Le même compte que « 1 an », divisé par les mois vraiment passés : celui en cours ne pèse pas un mois entier */
    const year = result(ledger, "year", Date.now());
    const passed = ledger.firstDate ? Math.max(1, Math.min(12, daysBetween(ledger.firstDate, ledger.today) / 30.44)) : 1;
    return { months: all, average: { gain: (year?.gain ?? 0) / passed, net: (year?.put ?? 0) / passed } };
  }, [ledger]);
  const values = months.map((m) => m[reading]);
  const s = scale(Math.min(0, ...values), Math.max(10, ...values), 3);
  const names = labels(s.marks);
  const show = reading === "gain" ? signed : eur;
  const picked = months.find((m) => m.month === (over ?? kept));
  const title = picked ? `${monthYear(picked.month)[0]!.toUpperCase()}${monthYear(picked.month).slice(1)} : ${show(picked[reading])}` : `En moyenne ${show(average[reading])} par mois`;
  return (
    <section className="o-partie">
      <div className="o-tete"><h3>Mois par mois</h3><Choices label="Montrer" options={READINGS} value={reading} onChange={setReading} /></div>
      {/* Sur sa ligne à elle : sa longueur change avec le mois, le graphique ne doit pas bouger */}
      <p className={`num o-petit o-coupe ${picked ? "o-fort" : "o-doux"}`} style={{ marginTop: 6 }} aria-live="polite">{title}</p>
      <div className="o-trace" style={{ marginTop: 18 }}>
        <div className="o-axe num" style={{ height: 180 }}>{s.marks.map((m, i) => <i key={m} style={{ right: 0, top: `${place(s, m)}%`, transform: "translateY(-50%)" }}>{names[i]}</i>)}</div>
        <div style={{ position: "relative", height: 180 }}>
          <div className="o-grands-traits" aria-hidden="true">{s.marks.map((m) => <i key={m} style={{ top: `${place(s, m)}%`, background: m === 0 ? "#8d7650" : "#33261a" }} />)}</div>
          <div className={`o-mois${picked ? " o-choisi" : ""}`} onPointerLeave={() => setOver(null)}>
            {months.map((m) => {
              const value = m[reading];
              const [zero, end] = [place(s, 0), place(s, value)];
              return (
                <button key={m.month} type="button" className={m === picked ? "o-vu" : undefined} aria-pressed={m.month === kept} aria-label={`${monthYear(m.month)} : ${show(value)}`} onPointerEnter={(e) => e.pointerType === "mouse" && setOver(m.month)} onClick={() => setKept(m.month === kept ? null : m.month)}>
                  <i style={{ top: `${Math.min(zero, end)}%`, height: `${Math.abs(end - zero)}%`, background: value < 0 ? DOWN : reading === "net" ? COLORS[0] : UP, borderRadius: value < 0 ? "0 0 4px 4px" : "4px 4px 0 0" }} />
                </button>
              );
            })}
          </div>
        </div>
        <span />
        <div className="o-lettres" aria-hidden="true">{months.map((m) => <span key={m.month} className={m === picked ? "o-vu" : undefined}>{LETTERS[Number(m.month.slice(5)) - 1]}</span>)}</div>
      </div>
    </section>
  );
}

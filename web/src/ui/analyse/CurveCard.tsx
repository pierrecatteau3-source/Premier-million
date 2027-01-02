import { useEffect, useMemo } from "react";
import { app, useApp } from "@/data/app";
import { evolution, recentNeeds, yearlyReturn } from "@/domain/evolution";
import { eur, percent, signed } from "@/domain/format";
import type { Ledger } from "@/domain/valuation";
import { Chart } from "../Chart";
import { useNav } from "../nav";
import { periodOf } from "../periods";
import { LINE, tone } from "../tool/scale";

const NAMES: [string, string] = ["de valeur", "versés"];

/** La valeur, ce que la période a rapporté, et la courbe. */
export function CurveCard({ ledger, name, unit, wide }: { ledger: Ledger; name: string; unit: string | null; wide: boolean }) {
  const { period } = useNav();
  const { loadingPrices, loadingRecent, offline } = useApp();
  const own = useMemo(() => evolution(ledger, period, Date.now()), [ledger, period]);
  const yearly = useMemo(() => yearlyReturn(ledger), [ledger]);
  const hourly = own?.hourly ?? false;
  useEffect(() => {
    if (hourly) void app.updateRecent(recentNeeds(ledger));
  }, [hourly, ledger]);
  const { text } = periodOf(period);
  /* Sans prix d'achat, dire « +0 € depuis le début » serait faux */
  const unknown = period === "all" && ledger.assets.every((a) => a.costUnknown);
  const lost = own && Math.round(own.gain) < 0;
  const facts = own && [
    { name: "Versé", value: unknown ? "—" : signed(own.put) },
    { name: "Revenus reçus", value: eur(own.income) },
    { name: "Frais", value: eur(own.fees) },
    { name: "Par an, depuis le début", value: yearly !== null ? percent(yearly) : ledger.assets.every((a) => a.costUnknown || a.dateUnknown) ? "—" : "Trop tôt" },
  ];
  return (
    <section className={`o-bloc o-courbe ${wide ? "o-c12" : "o-c8"}`} aria-label="Évolution">
      <div className="o-tete" style={{ alignItems: "flex-end" }}>
        <div>
          <p className="o-doux">{name}</p>
          <p className="o-valeur">{eur(ledger.totalAt(ledger.today))}</p>
          {unit && <p className="o-doux num">Prix actuel : <b className="o-fort" style={{ color: "#fff3d2" }}>{unit}</b></p>}
        </div>
        {own && (
          <div className="num" style={{ paddingBottom: 4 }}>
            {unknown ? <p className="o-doux">Prix d'achat à ajouter</p> : <p className={`o-fort ${tone(own.gain)}`} style={{ fontSize: 20, lineHeight: 1.3 }}>{signed(own.gain)} {own.ratio !== null && <span style={{ fontSize: 16 }}>({percent(own.ratio)})</span>}</p>}
            <p className="o-doux o-petit">{lost ? "Perdu" : "Gagné"} {text}</p>
          </div>
        )}
      </div>
      {(loadingPrices || offline) && <p className="o-doux o-petit" role="status" style={{ marginTop: 8 }}>{offline ? "Pas de réseau. Derniers cours connus." : "Je vais chercher les cours…"}</p>}
      {own && facts && (
        <>
          <div style={{ opacity: hourly && loadingRecent ? 0.5 : 1 }}>
            <Chart plain points={own.points} hourly={hourly} label={`Valeur ${text}`} names={NAMES} format={eur} color={LINE} />
          </div>
          <div className="o-legende o-doux">
            <span><i style={{ background: LINE }} aria-hidden="true" />Valeur</span>
            <span><i className="o-tirets" aria-hidden="true" />{own.whole ? "Ce que tu as versé" : "Départ et versements"}</span>
          </div>
          <dl className="o-kpis num">{facts.map((f) => <div key={f.name}><dt>{f.name}</dt><dd>{f.value}</dd></div>)}</dl>
        </>
      )}
    </section>
  );
}

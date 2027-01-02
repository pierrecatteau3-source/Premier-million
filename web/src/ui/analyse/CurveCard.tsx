import { useEffect, useMemo } from "react";
import { app, useApp } from "@/data/app";
import { monthOf } from "@/domain/dates";
import { evolution, recentNeeds } from "@/domain/evolution";
import { eur, percent, signed } from "@/domain/format";
import { Chart } from "../Chart";
import { nav, useNav } from "../nav";
import { periodOf } from "../periods";
import { LINE, tone } from "../tool/scale";
import { useShown } from "./shown";

const NAMES: [string, string] = ["de valeur", "versés"];

/** Le total, ce que la période a rapporté, la courbe, et le geste du mois. */
export function CurveCard({ unit, wide }: { unit: string | null; wide: boolean }) {
  const { period } = useNav();
  const { ledger, name } = useShown();
  const { facts, loadingPrices, loadingRecent, offline } = useApp();
  const own = useMemo(() => evolution(ledger, period, Date.now()), [ledger, period]);
  const hourly = own?.hourly ?? false;
  useEffect(() => {
    if (hourly) void app.updateRecent(recentNeeds(ledger));
  }, [hourly, ledger]);
  const { text } = periodOf(period);
  /* Sans prix d'achat, dire « +0 € depuis le début » serait faux */
  const unknown = period === "all" && ledger.assets.every((a) => a.costUnknown);
  const lost = own && Math.round(own.gain) < 0;
  const placed = ledger.totalAt(ledger.today);
  const { emergencyFund: aside, monthlySaving } = facts.profile;
  const month = monthOf(ledger.today);
  const paid = useMemo(() => Math.max(0, ledger.months().find((m) => m.month === month)?.net ?? 0), [ledger, month]);
  return (
    <section className={`o-bloc o-courbe ${wide ? "o-c12" : "o-c8"}`} aria-label="Évolution">
      <div className="o-tete" style={{ alignItems: "flex-end" }}>
        <div>
          <p className="o-doux">{name || "Ton total"}</p>
          <p className="o-valeur">{eur(name ? placed : placed + aside)}</p>
          {!name && aside > 0 && <p className="o-doux num">{eur(placed)} placés, {eur(aside)} de côté</p>}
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
      {own && (
        <>
          <div style={{ opacity: hourly && loadingRecent ? 0.5 : 1 }}>
            <Chart plain points={own.points} hourly={hourly} label={`Valeur ${text}`} names={NAMES} format={eur} color={LINE} />
          </div>
          <div className="o-legende o-doux">
            <span><i style={{ background: LINE }} aria-hidden="true" />{name ? "Valeur" : "Tes placements"}</span>
            <span><i className="o-tirets" aria-hidden="true" />{own.whole ? "Ce que tu as versé" : "Départ et versements"}</span>
          </div>
          <div className="o-gestes">
            {!name && (monthlySaving > 0 || paid > 0) && <p className="o-doux num">{eur(paid)}{monthlySaving > 0 ? ` sur ${eur(monthlySaving)}` : " versés"} ce mois-ci</p>}
            {!name && <button type="button" className="o-bt o-or" onClick={() => nav.open({ type: "paid" })}>J'ai versé</button>}
            <button type="button" className="o-bt o-pale" onClick={() => nav.open({ type: "curve" })}>Détails</button>
          </div>
        </>
      )}
    </section>
  );
}

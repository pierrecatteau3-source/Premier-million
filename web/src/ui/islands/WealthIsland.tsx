import { useMemo, useState } from "react";
import { useApp } from "@/data/app";
import { monthsBefore } from "@/domain/dates";
import { eur, percent, quantity, signed } from "@/domain/format";
import type { Asset, Movement } from "@/domain/types";
import { Chart } from "../Chart";
import { game, useGame } from "../game";
import { Choices } from "../parts/Choices";
import { PillarIcon } from "../parts/PillarIcon";
import { pillarOf, priceLine, shortDate } from "../words";

const PERIODS = [
  { value: 0, name: "6 mois", months: 6, text: "6 mois" },
  { value: 1, name: "1 an", months: 12, text: "1 an" },
  { value: 2, name: "2 ans", months: 24, text: "2 ans" },
  { value: 3, name: "Tout", months: 0, text: "toute la période" },
];
const tint = (gain: number): string => (gain < -0.0005 ? "rouge" : "vert");

export function wealthHead(app: ReturnType<typeof useApp>): { big: string; verdict: string; legend: string } {
  const { value, gain, invested, holdings } = app.view.context;
  return {
    big: eur(value),
    verdict: holdings.length ? `${signed(gain)} de gains${invested > 0 ? `, soit ${percent(gain / invested)}` : ""}.` : "Aucun ballon ne vole encore.",
    legend: holdings.length ? "Plus un ballon est gros, plus il pèse. Plus il vole haut, plus il a gagné." : "Chaque placement devient une montgolfière.",
  };
}

/** Patrimoine : un placement choisi, et la liste de tous. */
export function WealthIsland() {
  const { facts, view, loadingPrices } = useApp();
  const s = useGame();
  const { holdings, value } = view.context;
  const today = view.ledger.today;
  const h = holdings[Math.min(s.asset, holdings.length - 1)];
  const idle = facts.assets.filter((a) => !holdings.some((x) => x.asset.id === a.id));
  const act = (kind: Movement["type"], asset: Asset) => () => game.open({ type: "movement", assetId: asset.id, kind });
  return (
    <div className="cote">
      {h && (
        <div className="panneau fiche">
          <div className="entete" style={{ alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 11 }}><PillarIcon pillar={pillarOf(h.asset)} /><h2 className="jeu t21">{h.asset.name}</h2></div>
            <span className="jeu num t26 jaune serre">{eur(h.value)}</span>
          </div>
          <div className="fil-de-lignes">
            <div><span>Prix payé</span><span className="num gras serre">{eur(h.cost)}</span></div>
            <div><span>Gain</span><span className={`num gras serre ${tint(h.gain)}`}>{signed(h.gain)} ({percent(h.gainRatio)})</span></div>
            <div><span>Part du total</span><span className="num gras serre">{Math.round(value > 0 ? (h.value / value) * 100 : 0)} %</span></div>
            {h.quantity > 0 && h.asset.pricing === "market" && <div><span>Parts</span><span className="num gras serre">{quantity(h.quantity)}</span></div>}
            {h.income > 0 && <div><span>Revenus reçus</span><span className="num gras serre">{eur(h.income)}</span></div>}
            {Math.abs(h.realized) >= 0.5 && <div><span>Gains des ventes</span><span className={`num gras serre ${tint(h.realized)}`}>{signed(h.realized)}</span></div>}
          </div>
          {h.asset.pricing === "market" && <p className="petit" style={{ marginTop: 14, fontSize: 14 }}>{loadingPrices && h.price?.source === "Prix payé" ? "Je vais chercher le cours…" : priceLine(h.price, today)}</p>}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9, marginTop: 16 }}>
            <button type="button" className="or lien" onClick={act("buy", h.asset)}>{h.asset.pricing === "market" ? "Acheter" : "Verser"}</button>
            <button type="button" className="sombre lien" onClick={act("sell", h.asset)}>{h.asset.pricing === "market" ? "Vendre" : "Retirer"}</button>
            <button type="button" className="sombre lien" onClick={act("income", h.asset)}>Revenu reçu</button>
            {h.asset.pricing === "manual" ? <button type="button" className="sombre lien" onClick={() => game.open({ type: "estimate", assetId: h.asset.id })}>Sa valeur</button> : <button type="button" className="sombre lien" onClick={() => game.open({ type: "asset", asset: h.asset })}>Modifier</button>}
          </div>
          {h.asset.pricing === "manual" && <button type="button" className="sombre lien" style={{ marginTop: 9 }} onClick={() => game.open({ type: "asset", asset: h.asset })}>Modifier</button>}
        </div>
      )}
      <div className="panneau defile" style={{ padding: "16px 16px 18px" }}>
        <h2 className="jeu t21" style={{ margin: "0 4px 11px" }}>{holdings.length > 1 ? `Tes ${holdings.length} ballons` : "Tes ballons"}</h2>
        <div className="colonne" style={{ gap: 8 }}>
          {holdings.map((x, i) => (
            <button key={x.asset.id} type="button" className={`quete${x === h ? " faite" : ""}`} aria-pressed={x === h} onClick={() => game.touch(i)}>
              <PillarIcon pillar={pillarOf(x.asset)} size={34} />
              <span className="gras" style={{ flex: "1 1 auto", lineHeight: 1.25 }}>{x.asset.name}</span>
              <span style={{ textAlign: "right" }}><span className="num gras serre" style={{ display: "block", lineHeight: 1.25 }}>{eur(x.value)}</span><span className={`num ${tint(x.gain)}`} style={{ display: "block", fontSize: 14, lineHeight: 1.3 }}>{percent(x.gainRatio)}</span></span>
            </button>
          ))}
          {idle.map((a) => (
            <button key={a.id} type="button" className="quete" onClick={() => game.open(facts.movements.some((m) => m.assetId === a.id) ? { type: "asset", asset: a } : { type: "movement", assetId: a.id, kind: "buy" })}>
              <PillarIcon pillar={pillarOf(a)} size={34} />
              <span className="gras" style={{ flex: "1 1 auto", lineHeight: 1.25 }}>{a.name}</span>
              <span className="doux" style={{ fontSize: 14 }}>{facts.movements.some((m) => m.assetId === a.id) ? "Vendu" : "Aucun achat"}</span>
            </button>
          ))}
          {!facts.assets.length && <p className="petit" style={{ margin: "0 4px" }}>PEA, crypto, SCPI, appartement, livret : tout peut voler.</p>}
          <button type="button" className="or lien" style={{ marginTop: 6 }} onClick={() => game.open({ type: "asset" })}>Ajouter un placement</button>
        </div>
      </div>
    </div>
  );
}

const verb = (m: Movement, a: Asset): string => (m.type === "income" ? "Revenu" : a.pricing === "manual" ? (m.type === "buy" ? "Versement" : "Retrait") : m.type === "buy" ? "Achat" : "Vente");

/** Sous l'île : la courbe, puis les mouvements. */
export function WealthDetails() {
  const { facts, view } = useApp();
  const { period } = useGame();
  const [all, setAll] = useState(false);
  const { ledger } = view;
  const { today } = ledger;
  const p = PERIODS[period]!;
  const first = ledger.firstDate;
  const points = useMemo(() => {
    if (!first || first >= today) return null;
    const from = p.months ? monthsBefore(today, p.months) : first;
    return ledger.curve(from < first ? first : from);
  }, [ledger, first, today, p.months]);
  if (!facts.movements.length) return null;
  const [a, z] = [points?.[0], points?.at(-1)];
  const incomes = a && z ? ledger.incomeAt(z.date) - ledger.incomeAt(a.date) : 0;
  const gained = a && z ? z.value - z.invested - (a.value - a.invested) + incomes : 0;
  const put = a && z ? z.invested - a.invested : 0;
  const text = `${signed(gained)} de gains sur ${p.text}, ${put < 0 ? `et ${eur(-put)} retirés` : `en plus de ${eur(put)} versés`}.`;
  const assets = new Map(facts.assets.map((x) => [x.id, x]));
  const moves = [...ledger.movements].reverse();
  return (
    <>
      <section className="panneau bloc">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: "16px 28px", marginBottom: 22 }}>
          <div><h2 className="jeu t28" style={{ marginBottom: 8 }}>Ton historique</h2><p className="doux">{points ? text : "La courbe commence demain."}</p></div>
          <Choices label="Période" options={PERIODS} value={period} onChange={(v) => game.set({ period: v })} />
        </div>
        {points && (
          <>
            <div className="legende"><span><i style={{ background: "#f2c75c" }} />Valeur</span><span><i style={{ background: "#a08a66" }} />Ce que tu as versé</span></div>
            <Chart points={points} label={text} />
          </>
        )}
      </section>
      <section className="panneau bloc">
        <h2 className="jeu t28" style={{ marginBottom: 16 }}>Derniers mouvements</h2>
        <div>
          {(all ? moves : moves.slice(0, 6)).map((m) => {
            const asset = assets.get(m.assetId)!;
            return (
              <button key={m.id} type="button" className="rang touche" onClick={() => game.open({ type: "movement", assetId: asset.id, kind: m.type, movement: m })} aria-label={`Modifier : ${verb(m, asset)} ${asset.name}, ${eur(m.amount)}, ${shortDate(m.date)}`}>
                <PillarIcon pillar={pillarOf(asset)} size={40} />
                <span style={{ flex: "1 1 auto" }}><span className="gras" style={{ display: "block", fontSize: 18, lineHeight: 1.3 }}>{asset.name}</span><span className="doux" style={{ display: "block", fontSize: 15, lineHeight: 1.35 }}>{verb(m, asset)} du {shortDate(m.date)}{m.quantity > 0 ? `, ${quantity(m.quantity)} ${m.quantity >= 2 ? "parts" : "part"}` : ""}</span></span>
                <span className="jeu num jaune serre" style={{ fontSize: 22 }}>{m.type === "sell" ? "−" : "+"}{eur(m.amount)}</span>
              </button>
            );
          })}
        </div>
        {moves.length > 6 && <div className="boutons" style={{ marginTop: 18 }}><button type="button" className="sombre lien" onClick={() => setAll(!all)}>{all ? "Voir moins" : `Voir les ${moves.length} mouvements`}</button></div>}
      </section>
    </>
  );
}

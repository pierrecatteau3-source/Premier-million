import { useMemo, useState } from "react";
import { useApp } from "@/data/app";
import { monthsBefore } from "@/domain/dates";
import { eur, percent, quantity, signed } from "@/domain/format";
import type { Asset, Movement } from "@/domain/types";
import { PILIERS } from "@/engine";
import { Chart } from "../Chart";
import { game, useGame } from "../game";
import { Choices } from "../parts/Choices";
import { PillarIcon } from "../parts/PillarIcon";
import { nick, pillarOf, priceLine, roughly, shortDate } from "../words";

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
    verdict: holdings.length && Math.abs(gain) < 0.5 ? "Ni gain ni perte, pour l'instant." : holdings.length ? `${signed(gain)} de gains${invested > 0 ? `, soit ${percent(gain / invested)}` : ""}.` : "Aucun ballon ne vole encore.",
    legend: holdings.length ? "Plus un ballon est gros, plus il pèse. Plus il vole haut, plus il a gagné. S'il rougit et fume, il perd." : "Chaque placement devient une montgolfière.",
  };
}

/** Un ballon touché : ce qu'il vaut, et ce qu'on peut y noter. */
export function BalloonCard() {
  const { view, loadingPrices } = useApp();
  const s = useGame();
  const { holdings, value } = view.context;
  const today = view.ledger.today;
  const h = holdings[Math.min(s.asset, holdings.length - 1)];
  const act = (kind: Movement["type"], asset: Asset) => () => game.open({ type: "movement", assetId: asset.id, kind });
  if (!h) return null;
  return (
        <div className="panneau fiche">
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}><PillarIcon pillar={pillarOf(h.asset)} /><h2 className="jeu t21" title={h.asset.name}>{nick(h.asset.name)}</h2></div>
          <p className="jeu num t34 jaune" style={{ marginTop: 8 }}>{eur(h.value)}</p>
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
  );
}

/** Le tableau de vol : tout le portefeuille d'un coup d'œil, du plus gros au plus petit. */
export function PortfolioDetails() {
  const { facts, view } = useApp();
  const { holdings, value, gain, invested } = view.context;
  const traded = new Set(facts.movements.map((m) => m.assetId));
  const idle = facts.assets.filter((a) => !holdings.some((x) => x.asset.id === a.id));
  if (!facts.assets.length) return <p>PEA, crypto, SCPI, appartement, livret : tout peut voler. Ajoute un placement, et il s'affiche ici.</p>;
  return (
    <>
      <dl className="resume">
        <div><dt>Valeur</dt><dd className="jeu num jaune">{eur(value)}</dd></div>
        <div><dt>Versé</dt><dd className="jeu num">{eur(invested)}</dd></div>
        <div><dt>Gains</dt><dd className={`jeu num ${tint(gain)}`}>{signed(gain)}{invested > 0 && <span className="num"> {percent(gain / invested)}</span>}</dd></div>
      </dl>
      {holdings.length > 1 && <div aria-hidden="true" className="lots" style={{ margin: 0 }}>{holdings.map((h) => <span key={h.asset.id} className="lot" style={{ flexBasis: `${(h.value / value) * 100}%`, background: PILIERS[pillarOf(h.asset)]!.css }} />)}</div>}
      <div className="lignes-portefeuille">
        {holdings.map((h, i) => {
          const share = value > 0 ? h.value / value : 0;
          return (
            <button key={h.asset.id} type="button" className="placement" onClick={() => game.fromBoard(String(i))}>
              <PillarIcon pillar={pillarOf(h.asset)} size={34} />
              <span className="coupe" title={h.asset.name}>{nick(h.asset.name)}</span>
              <span className="num gras serre">{eur(h.value)}</span>
              <span className="part"><i style={{ width: `${(share * 100).toFixed(1)}%`, background: PILIERS[pillarOf(h.asset)]!.css }} /></span>
              <span className="num doux">{Math.round(share * 100)} %</span>
              <span className={`num serre ${tint(h.gain)}`}>{percent(h.gainRatio)}</span>
            </button>
          );
        })}
      </div>
      {idle.length > 0 && (
        <section>
          <h3 className="jeu t21" style={{ marginBottom: 12 }}>Vendus, ou pas encore achetés</h3>
          <div className="lignes-portefeuille">
            {idle.map((a) => (
              <button key={a.id} type="button" className="placement" onClick={() => game.open(traded.has(a.id) ? { type: "asset", asset: a } : { type: "movement", assetId: a.id, kind: "buy" })}>
                <PillarIcon pillar={pillarOf(a)} size={34} />
                <span className="coupe" title={a.name}>{nick(a.name)}</span>
                <span className="doux serre">{traded.has(a.id) ? "Vendu" : "Aucun achat"}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const verb = (m: Movement, a: Asset): string => (m.type === "income" ? "Revenu" : a.pricing === "manual" ? (m.type === "buy" ? "Versement" : "Retrait") : m.type === "buy" ? "Achat" : "Vente");

/** Le coffre : la courbe, puis les mouvements. */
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
  if (!facts.movements.length) return <p>Le coffre est vide. Il se remplit avec tes achats et tes ventes.</p>;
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
        <div className="tete-courbe">
          <div><h3 className="jeu t28" style={{ marginBottom: 6 }}>La courbe</h3><p className="doux">{points ? text : "La courbe commence demain."}</p></div>
          <Choices wide label="Période" options={PERIODS} value={period} onChange={(v) => game.set({ period: v })} />
        </div>
        {points && (
          <>
            <div className="legende"><span><i style={{ background: "#f2c75c" }} />Valeur</span><span><i style={{ background: "#a08a66" }} />Ce que tu as versé</span></div>
            <Chart points={points} label={text} />
          </>
        )}
      </section>
      <section className="panneau bloc">
        <h3 className="jeu t28" style={{ marginBottom: 16 }}>Derniers mouvements</h3>
        <div>
          {(all ? moves : moves.slice(0, 6)).map((m) => {
            const asset = assets.get(m.assetId)!;
            return (
              <button key={m.id} type="button" className="rang touche" onClick={() => game.open({ type: "movement", assetId: asset.id, kind: m.type, movement: m })} aria-label={`Modifier : ${verb(m, asset)} ${asset.name}, ${eur(m.amount)}, ${shortDate(m.date)}`}>
                <PillarIcon pillar={pillarOf(asset)} size={36} />
                <span style={{ flex: "1 1 auto" }}><span className="coupe" style={{ fontSize: 17 }}>{nick(asset.name)}</span><span className="doux coupe" style={{ fontSize: 14, fontWeight: 400 }}>{verb(m, asset)}, {shortDate(m.date)}{m.quantity > 0 ? `, ${roughly(m.quantity)} ${m.quantity >= 2 ? "parts" : "part"}` : ""}</span></span>
                <span className="jeu num jaune serre montant">{m.type === "sell" ? "−" : "+"}{eur(m.amount)}</span>
              </button>
            );
          })}
        </div>
        {moves.length > 6 && <div className="boutons" style={{ marginTop: 18 }}><button type="button" className="sombre lien" onClick={() => setAll(!all)}>{all ? "Voir moins" : `Voir les ${moves.length} mouvements`}</button></div>}
      </section>
    </>
  );
}

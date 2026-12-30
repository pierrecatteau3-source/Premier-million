import { useMemo, useState, type ReactNode } from "react";
import { useApp } from "@/data/app";
import { monthsBefore } from "@/domain/dates";
import { eur, percent, quantity, signed } from "@/domain/format";
import { PILLARS, type Asset, type Movement } from "@/domain/types";
import type { AssetState, Ledger } from "@/domain/valuation";
import { PILIERS } from "@/engine";
import { Chart, GOLD } from "../Chart";
import { game, useGame } from "../game";
import { Chevron } from "../parts/Chevron";
import { Choices } from "../parts/Choices";
import { PillarIcon } from "../parts/PillarIcon";
import { nick, pillarName, pillarOf, priceLine, roughly, shortDate } from "../words";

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

/** La courbe d'un compte et ce qu'il a gagné ou perdu, sur la période choisie. */
function Growth({ ledger, title, color = GOLD }: { ledger: Ledger; title?: string; color?: string }) {
  const { period } = useGame();
  const { firstDate: first, today } = ledger;
  const p = PERIODS[period]!;
  const start = first && p.months ? monthsBefore(today, p.months) : first;
  /* Depuis le premier achat : on part de zéro, pour qu'il compte lui aussi */
  const whole = !first || !start || start <= first;
  const from = whole ? first : start;
  const points = useMemo(() => (from && from < today ? ledger.curve(from) : null), [ledger, from, today]);
  const gained = ledger.gainAt(today) - (whole ? 0 : ledger.gainAt(from!));
  const put = ledger.investedAt(today) - (whole ? 0 : ledger.investedAt(from!));
  const loss = Math.round(gained) < 0;
  const text = `${loss ? `${eur(-gained)} de pertes` : `${signed(gained)} de gains`} sur ${p.text}, ${put < 0 ? `et ${eur(-put)} retirés` : `${loss ? "pour" : "en plus de"} ${eur(put)} versés`}.`;
  return (
    <>
      <div className="tete-courbe">
        <div>{title && <h3 className="jeu t28" style={{ marginBottom: 6 }}>{title}</h3>}<p className="doux">{points ? text : "La courbe commence demain."}</p></div>
        <Choices wide label="Période" options={PERIODS} value={period} onChange={(v) => game.set({ period: v })} />
      </div>
      {points && (
        <>
          <div className="legende"><span><i style={{ background: color }} />Valeur</span><span><i style={{ background: "#a08a66" }} />Ce que tu as versé</span></div>
          <Chart points={points} label={text} color={color} />
        </>
      )}
    </>
  );
}

/** Une ligne du portefeuille : ce que ça pèse, et ce que ça gagne. */
function Line({ pillar, name, title, value, share, children }: { pillar: number; name: string; title?: string; value: number; share: number; children: ReactNode }) {
  return (
    <>
      <PillarIcon pillar={pillar} size={34} />
      <span className="coupe" title={title}>{name}</span>
      <span className="num gras serre">{eur(value)}</span>
      <span className="part"><i style={{ width: `${(share * 100).toFixed(1)}%`, background: PILIERS[pillar]!.css }} /></span>
      <span className="num doux">{Math.round(share * 100)} %</span>
      {children}
    </>
  );
}

function Placements({ list }: { list: AssetState[] }) {
  const { holdings, value } = useApp().view.context;
  return (
    <div className="lignes-portefeuille">
      {list.map((h) => (
        <button key={h.asset.id} type="button" className="placement" onClick={() => game.fromBoard(String(holdings.indexOf(h)))}>
          <Line pillar={pillarOf(h.asset)} name={nick(h.asset.name)} title={h.asset.name} value={h.value} share={value > 0 ? h.value / value : 0}>
            <span className={`num serre ${tint(h.gain)}`}>{percent(h.gainRatio)}</span>
          </Line>
        </button>
      ))}
    </div>
  );
}

/** Les quatre piliers, du plus gros au plus petit. Chacun se déplie sur sa courbe et ses placements. */
function Pillars() {
  const { view } = useApp();
  const { unfolded } = useGame();
  const { ledger } = view;
  const { holdings, pillars, value } = view.context;
  const groups = useMemo(() => PILLARS.map((p, i) => {
    const own = ledger.only(p);
    return { i, own, value: pillars[i]!, invested: own.investedAt(ledger.today), gain: own.gainAt(ledger.today) };
  }).sort((a, b) => b.value - a.value), [ledger, pillars]);
  return (
    <div className="lignes-portefeuille">
      {groups.map(({ i, own, value: worth, invested, gain }) => {
        const share = value > 0 ? worth / value : 0;
        if (!own.movements.length) return <div key={i} className="groupe"><div className="placement vide"><Line pillar={i} name={pillarName(i)} value={worth} share={share}><span className="doux serre">Rien ici</span></Line></div></div>;
        const open = unfolded.includes(i);
        const list = holdings.filter((h) => pillarOf(h.asset) === i);
        const closed = gain - list.reduce((sum, h) => sum + h.gain, 0);
        return (
          <section key={i} className="groupe">
            <button type="button" className="placement" aria-expanded={open} aria-controls={`pilier-${i}`} onClick={() => game.set({ unfolded: open ? unfolded.filter((x) => x !== i) : [...unfolded, i] })}>
              <Line pillar={i} name={pillarName(i)} value={worth} share={share}>
                <span className={`num serre ${tint(gain)}`}>{signed(gain)}{invested > 0 && ` (${percent(gain / invested)})`}</span>
              </Line>
              <span className="suite"><Chevron /></span>
            </button>
            {open && (
              <div id={`pilier-${i}`} className="deplie">
                <Growth ledger={own} color={`#${PILIERS[i]!.teinte.toString(16).padStart(6, "0")}`} />
                <Placements list={list} />
                {Math.abs(closed) >= 1 && <p className="petit">Les gains comptent aussi {signed(closed)} de ventes et de revenus reçus.</p>}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

const VIEWS = [{ value: "each" as const, name: "Détail" }, { value: "pillars" as const, name: "Par pilier" }];

/** Le tableau de vol : tout le portefeuille d'un coup d'œil, un placement par ligne ou rangé par pilier. */
export function PortfolioDetails() {
  const { facts, view } = useApp();
  const { portfolio } = useGame();
  const { holdings, pillars, value, gain, invested } = view.context;
  const grouped = portfolio === "pillars";
  const lots = grouped ? pillars.map((v, i) => ({ id: String(i), v, i })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v) : holdings.map((h) => ({ id: h.asset.id, v: h.value, i: pillarOf(h.asset) }));
  const traded = new Set(facts.movements.map((m) => m.assetId));
  const idle = facts.assets.filter((a) => !holdings.some((x) => x.asset.id === a.id));
  if (!facts.assets.length) return <p>PEA, crypto, SCPI, appartement, livret : tout peut voler. Ajoute un placement, et il s'affiche ici.</p>;
  return (
    <>
      <div style={{ maxWidth: 420 }}><Choices wide label="Affichage" options={VIEWS} value={portfolio} onChange={(v) => game.set({ portfolio: v })} /></div>
      <dl className="resume">
        <div><dt>Valeur</dt><dd className="jeu num jaune">{eur(value)}</dd></div>
        <div><dt>Versé</dt><dd className="jeu num">{eur(invested)}</dd></div>
        <div><dt>Gains</dt><dd className={`jeu num ${tint(gain)}`}>{signed(gain)}{invested > 0 && <span className="num"> {percent(gain / invested)}</span>}</dd></div>
      </dl>
      {lots.length > 1 && <div aria-hidden="true" className="lots" style={{ margin: 0 }}>{lots.map((x) => <span key={x.id} className="lot" style={{ flexBasis: `${(x.v / value) * 100}%`, background: PILIERS[x.i]!.css }} />)}</div>}
      {grouped ? <Pillars /> : <Placements list={holdings} />}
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
  const [all, setAll] = useState(false);
  const { ledger } = view;
  if (!facts.movements.length) return <p>Le coffre est vide. Il se remplit avec tes achats et tes ventes.</p>;
  const assets = new Map(facts.assets.map((x) => [x.id, x]));
  const moves = [...ledger.movements].reverse();
  return (
    <>
      <section className="panneau bloc">
        <Growth ledger={ledger} title="La courbe" />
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

import { useMemo, useRef, useState, type ReactNode } from "react";
import { useApp } from "@/data/app";
import { eur, percent, quantity, signed } from "@/domain/format";
import { PILLARS, type Asset, type Movement } from "@/domain/types";
import type { AssetState } from "@/domain/valuation";
import { calme, PILIERS } from "@/engine";
import { Evolution } from "../Evolution";
import { game, useGame } from "../game";
import { Chevron } from "../parts/Chevron";
import { Choices } from "../parts/Choices";
import { PillarIcon } from "../parts/PillarIcon";
import { nick, pillarName, pillarOf, priceLine, roughly, shortDate } from "../words";

const tint = (gain: number): string => (gain < -0.0005 ? "rouge" : "vert");

export function wealthHead(app: ReturnType<typeof useApp>): { big: string; verdict: string; legend: string } {
  const { value, gain, invested, holdings } = app.view.context;
  return {
    big: eur(value),
    verdict: holdings.length && Math.abs(gain) < 0.5 ? "Ni gain ni perte, pour l'instant." : holdings.length ? `${signed(gain)} de gains${invested > 0 ? `, soit ${percent(gain / invested)}` : ""}.` : "Aucun ballon ne vole encore.",
    legend: holdings.length ? "Plus un ballon est gros, plus il pèse. Plus il vole haut, plus il a gagné. S'il rougit et fume, il perd." : "Chaque placement devient une montgolfière.",
  };
}

/** Les comptes d'un placement, une ligne par chiffre. */
function Accounts({ h }: { h: AssetState }) {
  const { value } = useApp().view.context;
  return (
    <div className="fil-de-lignes">
      <div><span>Prix payé</span><span className="num gras serre">{eur(h.cost)}</span></div>
      <div><span>Gain</span><span className={`num gras serre ${tint(h.gain)}`}>{signed(h.gain)} ({percent(h.gainRatio)})</span></div>
      <div><span>Part du total</span><span className="num gras serre">{Math.round(value > 0 ? (h.value / value) * 100 : 0)} %</span></div>
      {h.quantity > 0 && h.asset.pricing === "market" && <div><span>Parts</span><span className="num gras serre">{quantity(h.quantity)}</span></div>}
      {h.income > 0 && <div><span>Revenus reçus</span><span className="num gras serre">{eur(h.income)}</span></div>}
      {Math.abs(h.realized) >= 0.5 && <div><span>Gains des ventes</span><span className={`num gras serre ${tint(h.realized)}`}>{signed(h.realized)}</span></div>}
    </div>
  );
}

/** Un ballon touché : ce qu'il vaut, et ce qu'on peut y noter. */
export function BalloonCard() {
  const { view, loadingPrices } = useApp();
  const s = useGame();
  const { holdings } = view.context;
  const today = view.ledger.today;
  const h = holdings[Math.min(s.asset, holdings.length - 1)];
  const act = (kind: Movement["type"], asset: Asset) => () => game.open({ type: "movement", assetId: asset.id, kind });
  if (!h) return null;
  return (
        <div className="panneau fiche">
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}><PillarIcon pillar={pillarOf(h.asset)} /><h2 className="jeu t21" title={h.asset.name}>{nick(h.asset.name)}</h2></div>
          <p className="jeu num t34 jaune" style={{ marginTop: 8 }}>{eur(h.value)}</p>
          <Accounts h={h} />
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

const LINE_ID = "ligne-";
const colorOf = (pillar: number): string => `#${PILIERS[pillar]!.teinte.toString(16).padStart(6, "0")}`;

/** Une ligne qui se déplie sur son détail. */
function Fold({ id, line, children }: { id: string; line: ReactNode; children: () => ReactNode }) {
  const { unfolded } = useGame();
  const open = unfolded.includes(id);
  const section = useRef<HTMLElement>(null);
  const toggle = (): void => {
    game.set({ unfolded: open ? unfolded.filter((x) => x !== id) : [...unfolded, id] });
    /* La courbe s'ouvre sous la ligne : on la remonte pour la voir en entier */
    if (!open) requestAnimationFrame(() => section.current?.scrollIntoView({ block: "start", behavior: calme() ? "auto" : "smooth" }));
  };
  return (
    <section ref={section} className="groupe">
      <button type="button" className="placement" aria-expanded={open} aria-controls={LINE_ID + id} onClick={toggle}>
        {line}
        <span className="suite"><Chevron /></span>
      </button>
      {open && <div id={LINE_ID + id} className="deplie">{children()}</div>}
    </section>
  );
}

/** Un placement déplié : son évolution, ses comptes, et le chemin vers son ballon pour y toucher. */
function PlacementDetails({ h }: { h: AssetState }) {
  const { view, loadingPrices } = useApp();
  const { ledger } = view;
  const { asset } = h;
  const own = useMemo(() => ledger.only((a) => a.id === asset.id), [ledger, asset.id]);
  const market = asset.pricing === "market";
  return (
    <>
      <Evolution ledger={own} asset={asset} color={colorOf(pillarOf(asset))} />
      <Accounts h={h} />
      {market && <p className="petit">{loadingPrices && h.price?.source === "Prix payé" ? "Je vais chercher le cours…" : priceLine(h.price, ledger.today)}</p>}
      <div className="boutons"><button type="button" className="sombre lien" onClick={() => game.fromBoard(String(view.context.holdings.indexOf(h)))}>{market ? "Acheter, vendre ou modifier" : "Verser, retirer ou modifier"}</button></div>
    </>
  );
}

function Placements({ list }: { list: AssetState[] }) {
  const { value } = useApp().view.context;
  return (
    <div className="lignes-portefeuille">
      {list.map((h) => (
        <Fold key={h.asset.id} id={h.asset.id} line={
          <Line pillar={pillarOf(h.asset)} name={nick(h.asset.name)} title={h.asset.name} value={h.value} share={value > 0 ? h.value / value : 0}>
            <span className={`num serre ${tint(h.gain)}`}>{signed(h.gain)} ({percent(h.gainRatio)})</span>
          </Line>
        }>{() => <PlacementDetails h={h} />}</Fold>
      ))}
    </div>
  );
}

/** Les quatre piliers, du plus gros au plus petit. Chacun se déplie sur sa courbe et ses placements. */
function Pillars() {
  const { view } = useApp();
  const { ledger } = view;
  const { holdings, pillars, value } = view.context;
  const groups = useMemo(() => PILLARS.map((p, i) => {
    const own = ledger.only((a) => a.pillar === p);
    return { p, i, own, value: pillars[i]!, invested: own.investedAt(ledger.today), gain: own.gainAt(ledger.today) };
  }).sort((a, b) => b.value - a.value), [ledger, pillars]);
  return (
    <div className="lignes-portefeuille">
      {groups.map(({ p, i, own, value: worth, invested, gain }) => {
        if (!own.movements.length) return <div key={p} className="placement vide"><PillarIcon pillar={i} size={34} /><span className="coupe">{pillarName(i)}</span><span className="doux serre">Rien ici</span></div>;
        const list = holdings.filter((h) => pillarOf(h.asset) === i);
        const closed = gain - list.reduce((sum, h) => sum + h.gain, 0);
        return (
          <Fold key={p} id={p} line={
            <Line pillar={i} name={pillarName(i)} value={worth} share={value > 0 ? worth / value : 0}>
              <span className={`num serre ${tint(gain)}`}>{signed(gain)}{invested > 0 && ` (${percent(gain / invested)})`}</span>
            </Line>
          }>
            {() => (
              <>
                <Evolution ledger={own} color={colorOf(i)} />
                <Placements list={list} />
                {Math.abs(closed) >= 1 && <p className="petit">Les gains comptent aussi {signed(closed)} de ventes et de revenus reçus.</p>}
              </>
            )}
          </Fold>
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
        <Evolution ledger={ledger} title="La courbe" />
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

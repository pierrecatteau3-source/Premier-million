import { useState } from "react";
import { eur, num, percent, price, signed } from "@/domain/format";
import { GOLD, isNoted } from "@/domain/noted";
import type { Movement } from "@/domain/types";
import type { AssetState, Ledger } from "@/domain/valuation";
import { nav } from "../nav";
import { tone } from "../tool/scale";
import { pillarName, pillarOf, priceLine, priceNow, roughly, shortDate, verb } from "../words";

/** Un placement seul : ce qu'il a coûté, ce qu'il a gagné, et de quoi le corriger. */
export function PositionCard({ h, ledger, total }: { h: AssetState; ledger: Ledger; total: number }) {
  const { asset } = h;
  const noted = isNoted(ledger, asset.id);
  const gold = asset.instrument === GOLD;
  const own = ledger.only((a) => a.id === asset.id);
  const put = own.investedAt(ledger.today);
  const gain = own.gainAt(ledger.today);
  const unit = priceNow(h);
  const paid = asset.costUnknown || !h.quantity ? null : price(h.cost / h.quantity);
  const lines: { name: string; value: string; tone?: string }[] = [
    { name: "Catégorie", value: pillarName(pillarOf(asset)) },
    ...(unit ? [{ name: "Prix actuel", value: unit }] : []),
    ...(asset.pricing === "market" && h.quantity > 0 ? [{ name: gold ? "Poids" : "Tu en as", value: gold ? `${num(h.quantity, h.quantity % 1 ? 2 : 0)} g` : roughly(h.quantity) }, ...(paid ? [{ name: "Payé en moyenne", value: gold ? `${paid} le g` : paid }] : [])] : []),
    ...(asset.costUnknown ? [{ name: "Plus-value", value: "Prix d'achat à ajouter" }] : [{ name: noted ? "Payé en tout" : "Versé en tout", value: eur(put) }, { name: noted ? "Plus-value" : "Gain total", value: `${signed(gain)}${put > 0 ? ` (${percent(gain / put)})` : ""}`, tone: tone(gain) }]),
    { name: "Part de tes placements", value: `${Math.round(total > 0 ? (h.value / total) * 100 : 0)} %` },
  ];
  return (
    <section className="o-bloc o-c4" style={{ display: "flex", flexDirection: "column" }}>
      <h2 style={{ marginBottom: 6 }}>Ta position</h2>
      {lines.map((l) => <div key={l.name} className="o-ligne"><span className="o-doux">{l.name}</span><span className={`num o-fort ${l.tone ?? ""}`} style={{ textAlign: "right" }}>{l.value}</span></div>)}
      {asset.pricing === "market" && <p className="o-doux o-petit" style={{ marginTop: 10, textWrap: "pretty" }}>{priceLine(h.price, ledger.today)}</p>}
      <div style={{ marginTop: "auto", paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
        {noted && <button type="button" className="o-bt o-or" onClick={() => nav.open({ type: "noted", assetId: asset.id })}>Modifier</button>}
        <button type="button" className={`o-bt ${noted ? "o-pale" : "o-or"}`} onClick={() => nav.open({ type: "movement", assetId: asset.id, kind: "buy" })}>Noter une opération</button>
        <button type="button" className="o-lien" style={{ textAlign: "center" }} onClick={() => nav.open({ type: "asset", asset })}>Nom et catégorie</button>
      </div>
    </section>
  );
}

const SHOWN = 6;

/** Tout ce qui a été noté ou importé sur ce placement, du plus récent au plus ancien. Une ligne se corrige. */
export function MovesCard({ h, ledger, wide }: { h: AssetState; ledger: Ledger; wide: boolean }) {
  const [all, setAll] = useState(false);
  const moves = [...ledger.movementsOf(h.asset.id)].reverse();
  /* Seul le premier achat peut être sans prix ou sans date : les suivants ont été notés le jour même */
  const first = moves.at(-1);
  const open = (movement: Movement) => () => nav.open({ type: "movement", assetId: h.asset.id, kind: movement.type, movement });
  return (
    <section className={`o-bloc ${wide ? "o-c12" : "o-c5"}`}>
      <h2 style={{ marginBottom: 6 }}>Opérations</h2>
      {(all ? moves : moves.slice(0, SHOWN)).map((m) => (
        <button key={m.id} type="button" className="o-ligne" style={{ padding: "11px 0" }} onClick={open(m)}>
          <span><span style={{ display: "block", fontWeight: 500 }}>{verb(m, h.asset)}</span><span className="o-doux o-petit num">{h.asset.dateUnknown && m === first ? "Date à ajouter" : shortDate(m.date)}{m.quantity > 0 && h.asset.instrument !== GOLD ? `, ${roughly(m.quantity)} ${m.quantity >= 2 ? "parts" : "part"}` : ""}</span></span>
          <span className="num o-nw o-fort">{h.asset.costUnknown && m === first ? "—" : `${m.type === "sell" ? "−" : "+"}${eur(m.amount)}`}</span>
        </button>
      ))}
      {moves.length > SHOWN && <button type="button" className="o-lien" onClick={() => setAll(!all)}>{all ? "Voir moins" : `Voir les ${moves.length} opérations`}</button>}
    </section>
  );
}

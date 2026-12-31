import { useState } from "react";
import { app, newId, useApp } from "@/data/app";
import { eur, percent, price, signed } from "@/domain/format";
import { editNoted, GOLD, isGold, onlyBuy, removeAsset } from "@/domain/noted";
import type { Asset } from "@/domain/types";
import { usePrice } from "../add/useSearch";
import { nav } from "../nav";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { tone } from "../tool/scale";
import { nick } from "../words";
import { amountOf, dateFault, optional, positive, typed } from "./amounts";

const round = (n: number, digits = 2): number => Math.round(n * 10 ** digits) / 10 ** digits;

/** La fiche d'un bien noté à la main : sa valeur, son prix et sa date d'achat se changent d'un coup. */
export function NotedForm({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const { ledger } = useApp().view;
  const { today } = ledger;
  const buy = onlyBuy(ledger, asset.id);
  /* Plusieurs opérations : prix et dates se corrigent une par une, seule la valeur se change ici */
  const single = !!buy || !ledger.movementsOf(asset.id).some((m) => m.type !== "income");
  const state = ledger.state(asset);
  const market = asset.pricing === "market";
  const golden = asset.instrument === GOLD;
  const [weighed, setWeighed] = useState(golden);
  const live = usePrice(weighed && !golden ? GOLD : null);
  const each = weighed && !golden ? (live ?? 0) : (state.price?.value ?? 0);
  const start = typed(golden ? round(state.quantity) : Math.abs(state.value) < 100 ? round(state.value) : Math.round(state.value));
  const [value, setValue] = useState(start);
  const [paid, setPaid] = useState(asset.costUnknown || !buy ? "" : typed(round(golden ? buy.amount / buy.quantity : buy.amount)));
  const [date, setDate] = useState(asset.dateUnknown ? "" : (buy?.date ?? ""));
  const [tried, setTried] = useState(false);
  const [sure, setSure] = useState(false);

  const [v, p] = [amountOf(value), amountOf(paid)];
  const worth = weighed ? v * each : v;
  const cost = weighed ? v * p : p;
  const locked = market && !golden && !(each > 0);
  const faults = { value: positive(value, weighed ? "le poids" : "sa valeur") || (locked && value !== start ? "Son cours n'est pas encore arrivé. Réessaie dans un instant." : ""), paid: optional(paid), date: date ? dateFault(date, today) : "" };
  const show = (key: keyof typeof faults): string | undefined => (tried && faults[key]) || undefined;
  const save = (): void => {
    if (Object.values(faults).some(Boolean)) return setTried(true);
    const quantity = weighed ? v : !market ? 0 : value === start && buy ? buy.quantity : v / each;
    const saved: Asset = weighed ? { ...asset, pricing: "market", instrument: GOLD, kind: "gold" } : asset;
    app.commit((f) => editNoted(weighed && !golden ? { ...f, estimates: f.estimates.filter((e) => e.assetId !== asset.id) } : f, saved, { quantity, value: worth, paid: p > 0 ? cost : null, date: date || null }, ledger, newId));
    onClose();
    nav.say(`Modifié : ${nick(asset.name)}`);
  };
  const remove = (): void => {
    if (!sure) return setSure(true);
    app.commit((f) => removeAsset(f, asset.id));
    onClose();
    const { filter } = nav.state;
    if (filter?.type === "asset" && filter.id === asset.id) nav.focusOn(null);
    nav.say(`Supprimé : ${nick(asset.name)}`);
  };

  const known = worth > 0 && cost > 0;
  const property = asset.kind === "home" || asset.kind === "rental";
  return (
    <Dialog title={nick(asset.name)} onClose={onClose}>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        {market && !single ? <p className="petit">Ce placement a plusieurs opérations. Corrige-les une par une, dans sa page.</p> : (
          <div className="o-montant o-deux" style={single ? undefined : { gridTemplateColumns: "1fr" }}>
            <Field label={weighed ? "Poids, g" : "Valeur aujourd'hui, €"} inputMode="decimal" value={value} onChange={(t) => { setValue(t); setSure(false); }} placeholder="0" error={show("value")} help={property ? "Moins ce qu'il reste à rembourser." : undefined} />
            {single && <Field label={weighed ? "Payé, € le gramme" : "Prix d'achat, €"} inputMode="decimal" value={paid} onChange={(t) => { setPaid(t); setSure(false); }} placeholder="Facultatif" error={show("paid")} />}
          </div>
        )}
        {single && (
          <>
            <Field label="Date d'achat" type="date" max={today} value={date} onChange={(t) => { setDate(t); setSure(false); }} error={show("date")} />
            <div className="o-calcul num">
              <div><span className="o-doux">Plus-value</span>{known ? <span className={`o-fort ${tone(worth - cost)}`}>{signed(worth - cost)} ({percent((worth - cost) / cost)})</span> : <span className="o-doux o-fort">Prix d'achat à ajouter</span>}</div>
              {weighed && each > 0 && <p className="o-doux o-petit" style={{ marginTop: 4 }}>Or aujourd'hui : {price(each)} le gramme{v > 0 && `, soit ${eur(worth)}`}</p>}
            </div>
            {!weighed && !market && isGold(asset.name) && <button type="button" className="o-lien" onClick={() => { setWeighed(true); setValue(""); setPaid(""); }}>Le compter en grammes, au cours de l'or</button>}
          </>
        )}
        {(!market || single) && <button type="submit" className="or lien">Enregistrer</button>}
      </form>
      <button type="button" className="o-lien o-rouge" style={{ textAlign: "center" }} onClick={remove}>{sure ? "Oui, supprimer" : "Supprimer"}</button>
    </Dialog>
  );
}

import { useState } from "react";
import { app, newId, useApp } from "@/data/app";
import { nextBuy, type NextBuy } from "@/domain/evolution";
import { eur, price } from "@/domain/format";
import { GOLD, setMovement } from "@/domain/noted";
import type { Asset, Movement } from "@/domain/types";
import { firstOversold, splitFactor } from "@/domain/valuation";
import { nav } from "../nav";
import { Choices } from "../parts/Choices";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { nick, roughly, shortDate } from "../words";
import { amountOf, dateFault, optional, positive, typed } from "./amounts";

type Kind = Movement["type"];
const KINDS: { value: Kind; name: string }[] = [{ value: "buy", name: "Achat" }, { value: "sell", name: "Vente" }, { value: "income", name: "Revenu" }];

/** Combien de placements se proposent avant « Tous ». */
const FEW = 5;

/** « J'ai versé » : le montant et le placement sont déjà là, il reste à confirmer. */
export function PaidForm({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const [next] = useState(() => nextBuy(view.ledger, facts.profile.monthlySaving));
  return next && <OperationForm asset={next.assets[0]!} kind="buy" among={next} onClose={onClose} />;
}

/** Un achat, une vente ou un revenu : un montant suffit, le nombre de parts se déduit du cours du jour. `among` : les placements entre lesquels choisir. */
export function OperationForm({ asset: start, kind: first, among, onClose }: { asset: Asset; kind: Kind; among?: NextBuy; onClose: () => void }) {
  const { facts, view } = useApp();
  const { ledger } = view;
  const { today } = ledger;
  const [asset, setAsset] = useState(start);
  const [every, setEvery] = useState(false);
  const market = asset.pricing === "market";
  const gold = asset.instrument === GOLD;
  const [kind, setKind] = useState(first);
  const [amount, setAmount] = useState(among ? typed(among.amountFor(start)) : "");
  const [everything, setEverything] = useState(false);
  const [details, setDetails] = useState(false);
  const [date, setDate] = useState(today);
  const [fees, setFees] = useState("");
  const [parts, setParts] = useState("");
  const [refused, setRefused] = useState("");

  const a = amountOf(amount);
  const counted = market && kind !== "income";
  const all = kind === "sell" && everything;
  const each = market ? (ledger.priceAt(asset, date)?.value ?? 0) : 0;
  /* Le cours tient compte des divisions d'actions, le nombre de parts est celui de ce jour-là */
  const factor = splitFactor(ledger.splitsOf(asset), date);
  const count = !counted ? 0 : all ? ledger.quantityAt(asset, date) / factor : parts.trim() ? amountOf(parts) : each > 0 ? a / each / factor : 0;
  const day = date === today ? "Aujourd'hui" : `Le ${shortDate(date)}`;
  const unit = gold ? "g" : count >= 2 ? "parts" : "part";
  const help = kind === "income" ? `${day}, noté comme revenu.` : !market ? `${day}${amountOf(fees) > 0 ? `, avec ${eur(amountOf(fees))} de frais` : ", sans frais"}.` : a > 0 && count > 0 ? `${day}, soit ${roughly(count)} ${unit}${parts.trim() || all ? "" : ` au cours de ${price(each)}`}.` : each > 0 ? `${gold ? "Le gramme" : "Une part"} vaut ${price(each)}.` : "";

  const save = (): void => {
    const fault = positive(amount, "le montant") || dateFault(date, today) || optional(fees) || optional(parts) || (counted && !(count > 0) ? "Je n'ai pas son cours ce jour-là. Écris le nombre de parts." : "");
    if (fault) {
      if (counted && !(count > 0)) setDetails(true);
      return setRefused(fault);
    }
    const draft: Movement = { id: newId(), assetId: asset.id, type: kind, date, quantity: count, amount: a, fees: amountOf(fees) };
    const over = market ? firstOversold([...facts.movements.filter((m) => m.assetId === asset.id), draft], ledger.splitsOf(asset)) : null;
    if (over) return setRefused(`Tu n'avais pas autant de parts le ${shortDate(over)}.`);
    app.commit((f) => {
      const next = setMovement(f, draft);
      return !market && all ? { ...next, estimates: [...next.estimates.filter((e) => !(e.assetId === asset.id && e.date === date)), { id: newId(), assetId: asset.id, date, value: 0 }] } : next;
    });
    onClose();
    nav.say(`${eur(a)} noté sur ${nick(asset.name)}`);
  };
  const sellAll = (on: boolean): void => {
    setEverything(on);
    if (on && !amount.trim()) setAmount(typed(Math.round(ledger.valueAt(asset, date) * 100) / 100));
  };
  const pick = (a: Asset): void => {
    setAsset(a);
    setParts("");
    setRefused("");
    /* Un montant tapé reste, un montant proposé suit le placement */
    if (among && amount === typed(among.amountFor(asset))) setAmount(typed(among.amountFor(a)));
  };
  return (
    <Dialog title={among ? "J'ai versé" : nick(asset.name)} onClose={onClose}>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        {!among && <div className="o-large-seg"><Choices label="Opération" options={KINDS} value={kind} onChange={(k) => { setKind(k); setRefused(""); }} /></div>}
        <div className="o-montant"><Field label="Montant, €" inputMode="decimal" value={amount} onChange={(t) => { setAmount(t); setRefused(""); }} placeholder="0" help={help || undefined} /></div>
        {among && (
          <div className="o-idees" role="group" aria-label="Sur quel placement">
            {(every ? among.assets : among.assets.slice(0, FEW)).map((a) => <button key={a.id} type="button" className="o-bt o-pale" aria-pressed={a.id === asset.id} onClick={() => pick(a)}><span className="o-coupe">{nick(a.name)}</span></button>)}
            {!every && among.assets.length > FEW && <button type="button" className="o-bt o-pale o-jaune" onClick={() => setEvery(true)}>Tous ({among.assets.length})</button>}
            <button type="button" className="o-bt o-pale o-jaune" onClick={() => nav.go("add", { source: "hand" })}>Un nouveau</button>
          </div>
        )}
        {kind === "sell" && <label style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44 }}><input type="checkbox" checked={everything} onChange={(e) => sellAll(e.target.checked)} style={{ width: 22, height: 22, accentColor: "#e3b341" }} />J'ai tout vendu</label>}
        {details && (
          <div className="o-deux">
            <Field label="Date" type="date" max={today} value={date} onChange={setDate} />
            <Field label="Frais, €" inputMode="decimal" value={fees} onChange={setFees} placeholder="0" />
            {counted && !all && <Field label={gold ? "Poids, g" : "Nombre de parts"} inputMode="decimal" value={parts} onChange={setParts} placeholder={count > 0 ? roughly(count) : "Calculé tout seul"} />}
          </div>
        )}
        <button type="button" className="o-lien" aria-expanded={details} onClick={() => setDetails(!details)}>{details ? "Masquer la date et les frais" : "Changer la date ou les frais"}</button>
        {refused && <p className="o-perte" role="alert">{refused}</p>}
        <button type="submit" className="or lien">{a > 0 ? `Noter ${eur(a)}` : "Écris un montant"}</button>
      </form>
    </Dialog>
  );
}

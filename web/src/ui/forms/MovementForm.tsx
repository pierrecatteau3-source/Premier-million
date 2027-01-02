import { useState } from "react";
import { app, useApp } from "@/data/app";
import { price, quantity as showQuantity } from "@/domain/format";
import { setMovement } from "@/domain/noted";
import type { Asset, Movement } from "@/domain/types";
import { firstOversold } from "@/domain/valuation";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { shortDate } from "../words";
import { amountOf, dateFault, optional, positive, typed } from "./amounts";

type Props = { asset: Asset; movement: Movement; onClose: () => void };

/** Un achat, une vente ou un revenu déjà noté, à corriger ou à effacer. Un nouveau se note dans OperationForm. */
export function MovementForm({ asset, movement, onClose }: Props) {
  const kind = movement.type;
  const { facts, view } = useApp();
  const { ledger } = view;
  const { today } = ledger;
  const market = asset.pricing === "market";
  const counted = market && kind !== "income";
  const [date, setDate] = useState(movement.date);
  const [parts, setParts] = useState(typed(movement.quantity));
  const [amount, setAmount] = useState(typed(movement.amount));
  const [fees, setFees] = useState(typed(movement.fees));
  const [tried, setTried] = useState(false);
  const [sure, setSure] = useState(false);
  const [refused, setRefused] = useState("");

  const others = facts.movements.filter((m) => m.assetId === asset.id && m.id !== movement.id);
  const draft: Movement = { ...movement, date, quantity: counted ? amountOf(parts) : 0, amount: amountOf(amount), fees: amountOf(fees) };
  const held = counted && kind === "sell" ? ledger.quantityAt(asset, date) + (movement.date <= date ? movement.quantity : 0) : 0;
  const faults = {
    date: dateFault(date, today),
    parts: counted ? positive(parts, "le nombre de parts") : "",
    amount: positive(amount, "le montant"),
    fees: optional(fees),
  };
  const show = (key: keyof typeof faults): string | undefined => (tried && faults[key]) || undefined;
  /* Corriger ou effacer un achat peut rendre une vente impossible : on vérifie toute l'histoire */
  const oversold = (list: Movement[]): string | null => (market ? firstOversold(list, ledger.splitsOf(asset)) : null);

  const save = (): void => {
    setRefused("");
    if (Object.values(faults).some(Boolean)) return setTried(true);
    const day = oversold([...others, draft]);
    if (day) return setRefused(kind === "sell" ? `Tu n'avais pas autant de parts le ${shortDate(day)}.` : `Avec ça, tu aurais vendu plus que ce que tu avais le ${shortDate(day)}.`);
    app.commit((f) => {
      const next = setMovement(f, draft, movement);
      /* Corriger, c'est savoir : le prix et la date ne sont plus inconnus */
      const { costUnknown, dateUnknown, ...plain } = asset;
      const learned = kind === "buy" && (costUnknown || dateUnknown) ? { ...plain, ...(costUnknown && draft.amount === movement.amount ? { costUnknown } : {}), ...(dateUnknown && draft.date === movement.date ? { dateUnknown } : {}) } : null;
      return learned ? { ...next, assets: next.assets.map((a) => (a.id === asset.id ? learned : a)) } : next;
    });
    onClose();
  };
  const remove = (): void => {
    const day = oversold(others);
    if (day) return setRefused(`Impossible : tu aurais vendu plus que ce que tu avais le ${shortDate(day)}. Efface d'abord la vente.`);
    if (!sure) return setSure(true);
    app.commit((f) => setMovement(f, null, movement));
    onClose();
  };

  const each = draft.quantity > 0 && draft.amount > 0 ? `Soit ${price(draft.amount / draft.quantity)} la part.` : kind === "sell" ? "Ce que la vente t'a rapporté, avant les frais." : "Le total de l'ordre, sans les frais.";
  return (
    <Dialog title="Corriger" onClose={onClose}>
      <p className="gras" style={{ marginTop: -8 }}>{asset.name}</p>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="paire">
          <Field label="Date" type="date" value={date} max={today} onChange={setDate} error={show("date")} />
          {counted && <Field label="Nombre de parts" inputMode="decimal" value={parts} onChange={setParts} error={show("parts")} help={kind === "sell" ? <>Tu en avais {showQuantity(Math.max(0, held))}. {held > 0 && <button type="button" className="gras jaune" style={{ textDecoration: "underline" }} onClick={() => setParts(typed(held))}>Tout vendre</button>}</> : undefined} />}
        </div>
        <div className="paire">
          <Field label={kind === "income" ? "Montant reçu" : kind === "sell" ? (market ? "Montant de la vente" : "Montant retiré") : market ? "Prix payé" : "Montant versé"} unit="€" inputMode="decimal" value={amount} onChange={setAmount} error={show("amount")} help={counted ? each : kind === "income" ? "Un loyer, un dividende ou un intérêt versé sur ton compte." : undefined} />
          <Field label="Frais" unit="€" inputMode="decimal" value={fees} onChange={setFees} error={show("fees")} placeholder="0" />
        </div>
        {kind === "income" && <p className="petit">Un fonds qui réinvestit tout seul ses dividendes n'a rien à noter ici : c'est déjà dans son cours.</p>}
        {refused && <p className="reponse" role="alert">{refused}</p>}
        <button type="submit" className="or lien">Enregistrer</button>
      </form>
      <button type="button" className="sombre lien rouge" onClick={remove}>{sure ? "Oui, effacer ce mouvement" : "Effacer ce mouvement"}</button>
    </Dialog>
  );
}

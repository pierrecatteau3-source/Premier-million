import { useState } from "react";
import { app, newId, useApp } from "@/data/app";
import { eur } from "@/domain/format";
import type { Asset } from "@/domain/types";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { shortDate } from "../words";
import { amountOf, dateFault, positive } from "./amounts";

/** La valeur d'un bien suivi à la main, à une date. */
export function EstimateForm({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const { view } = useApp();
  const { ledger } = view;
  const { today } = ledger;
  const [date, setDate] = useState(today);
  const [value, setValue] = useState("");
  const [tried, setTried] = useState(false);
  const faults = { date: dateFault(date, today), value: /^\s*0+\s*€?\s*$/.test(value) ? "" : positive(value, "sa valeur") };
  const known = [...ledger.estimatesOf(asset.id)].reverse();
  const save = (): void => {
    if (faults.date || faults.value) return setTried(true);
    app.commit((f) => ({ ...f, estimates: [...f.estimates.filter((e) => !(e.assetId === asset.id && e.date === date)), { id: newId(), assetId: asset.id, date, value: amountOf(value) }] }));
    onClose();
  };
  const property = asset.kind === "home" || asset.kind === "rental";
  return (
    <Dialog title="Sa valeur" onClose={onClose}>
      <p className="gras" style={{ marginTop: -8 }}>{asset.name}, comptée {eur(ledger.valueAt(asset, today))} aujourd'hui</p>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="paire">
          <Field label="Elle valait" unit="€" inputMode="decimal" value={value} onChange={setValue} autoFocus error={(tried && faults.value) || undefined} help={property ? "Son prix de vente, moins ce qu'il reste à rembourser." : "La valeur totale, pas ce que tu as versé."} />
          <Field label="À cette date" type="date" value={date} max={today} onChange={setDate} error={(tried && faults.date) || undefined} />
        </div>
        <button type="submit" className="or lien">Enregistrer</button>
      </form>
      {known.length > 0 && (
        <div>
          <p className="petit gras" style={{ marginBottom: 6 }}>Valeurs déjà notées</p>
          {known.map((e) => <div key={e.id} className="rang" style={{ padding: "10px 0" }}><span style={{ flex: "1 1 auto" }}>{shortDate(e.date)}</span><span className="num gras">{eur(e.value)}</span><button type="button" className="sombre choix" aria-label={`Effacer la valeur du ${shortDate(e.date)}`} onClick={() => app.commit((f) => ({ ...f, estimates: f.estimates.filter((x) => x.id !== e.id) }))}>Effacer</button></div>)}
        </div>
      )}
    </Dialog>
  );
}

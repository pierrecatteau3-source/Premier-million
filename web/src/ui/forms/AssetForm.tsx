import { useState } from "react";
import { formatInstrument, isIsin, parseInstrument } from "@shared/instruments";
import { app, useApp } from "@/data/app";
import { removeAsset } from "@/domain/noted";
import { PILLARS, type Asset } from "@/domain/types";
import { nav } from "../nav";
import { Choices } from "../parts/Choices";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { nick, pillarName } from "../words";

const PILLAR_OPTIONS = PILLARS.map((value, i) => ({ value, name: pillarName(i) }));

/** Renommer un placement, le changer de catégorie, ou l'effacer. */
export function EditAssetForm({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const { facts } = useApp();
  const instrument = asset.instrument ? parseInstrument(asset.instrument) : null;
  const [name, setName] = useState(asset.name);
  const [pillar, setPillar] = useState(asset.pillar);
  const [isin, setIsin] = useState(instrument?.isin ?? "");
  const [sure, setSure] = useState(false);
  const moves = facts.movements.filter((m) => m.assetId === asset.id).length;
  const badIsin = isin.trim() !== "" && !isIsin(isin);
  const save = (): void => {
    if (!name.trim() || badIsin) return;
    const next: Asset = { ...asset, name: name.trim(), pillar };
    if (instrument?.kind === "equity") next.instrument = formatInstrument({ kind: "equity", symbol: instrument.symbol, ...(isin.trim() ? { isin: isin.trim().toUpperCase() } : {}) });
    app.commit((f) => ({ ...f, assets: f.assets.map((a) => (a.id === asset.id ? next : a)) }));
    onClose();
  };
  const remove = (): void => {
    if (!sure) return setSure(true);
    app.commit((f) => removeAsset(f, asset.id));
    onClose();
    nav.focusOn(null);
    nav.say(`Supprimé : ${nick(asset.name)}`);
  };
  return (
    <Dialog title="Modifier" onClose={onClose}>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Son nom" value={name} onChange={setName} maxLength={60} error={name.trim() ? undefined : "Donne-lui un nom"} />
        <div className="champ"><span className="petit gras">Sa catégorie</span><Choices label="Catégorie" options={PILLAR_OPTIONS} value={pillar} onChange={setPillar} /></div>
        {instrument?.kind === "equity" && <Field label="Code ISIN" value={isin} onChange={setIsin} placeholder="LU1681043599" autoCapitalize="characters" error={badIsin ? "Un ISIN a 12 caractères, comme LU1681043599" : undefined} help="Facultatif. Il permet de trouver le cours ailleurs si la première source tombe en panne." />}
        <button type="submit" className="or lien">Enregistrer</button>
      </form>
      <button type="button" className="sombre lien" onClick={() => nav.open({ type: "movement", assetId: asset.id, kind: "buy" })}>Ajouter un {asset.pricing === "market" ? "achat" : "versement"}</button>
      <button type="button" className="sombre lien rouge" onClick={remove}>{sure ? `Oui, effacer ${moves > 1 ? `ses ${moves} mouvements aussi` : "aussi son mouvement"}` : "Effacer ce placement"}</button>
      {sure && <p className="petit">Si tu l'as vendu, note plutôt la vente : son histoire reste dans ta courbe.</p>}
    </Dialog>
  );
}

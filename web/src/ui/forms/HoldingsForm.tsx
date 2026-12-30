import { useState } from "react";
import type { SearchResult } from "@shared/api";
import { app, newId, useApp } from "@/data/app";
import { sameAsset } from "@/data/imports";
import { monthsBefore } from "@/domain/dates";
import { eur, plural } from "@/domain/format";
import type { Asset, AssetKind, Estimate, Movement } from "@/domain/types";
import { game } from "../game";
import { Choices } from "../parts/Choices";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { KINDS, shortName } from "../words";
import { amountOf, optional, positive } from "./amounts";
import { MANUAL_KINDS } from "./AssetForm";
import { SearchBox } from "./SearchBox";

/** Une ligne : cotée avec un nombre de parts et un prix moyen, sinon avec ce qu'on y a mis et ce que ça vaut. */
interface Line {
  id: string;
  found: SearchResult | null;
  name: string;
  kind: AssetKind;
  parts: string;
  unit: string;
  put: string;
  worth: string;
}
const blank = (patch: Partial<Line>): Line => ({ id: newId(), found: null, name: "", kind: "home", parts: "", unit: "", put: "", worth: "", ...patch });

const SINCE = [{ value: 0, name: "Ce mois-ci" }, { value: 6, name: "6 mois" }, { value: 12, name: "1 an" }, { value: 24, name: "2 ans" }, { value: 60, name: "5 ans" }];

/** Tout noter d'un coup, sans retrouver chaque achat. */
export function HoldingsForm({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const today = view.ledger.today;
  const [lines, setLines] = useState<Line[]>([]);
  const [since, setSince] = useState(-1);
  const [tried, setTried] = useState(false);
  const change = (id: string, patch: Partial<Line>): void => setLines((all) => all.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const add = (r: SearchResult): void => {
    if (!lines.some((l) => l.found?.instrument === r.instrument)) setLines([...lines, blank({ found: r, name: shortName(r.name), kind: r.kind })]);
  };
  const faultsOf = (l: Line) =>
    l.found
      ? { name: "", parts: positive(l.parts, "le nombre de parts"), unit: positive(l.unit, "le prix moyen"), put: "", worth: "" }
      : { name: l.name.trim() ? "" : "Donne-lui un nom", parts: "", unit: "", put: positive(l.put, "ce que tu y as mis"), worth: optional(l.worth) };
  const total = lines.reduce((s, l) => s + (l.found ? amountOf(l.parts) * amountOf(l.unit) : amountOf(l.worth) || amountOf(l.put)), 0);
  const save = (): void => {
    if (!lines.length || since < 0 || lines.some((l) => Object.values(faultsOf(l)).some(Boolean))) return setTried(true);
    const date = since ? monthsBefore(today, since) : today;
    app.commit((f) => {
      const assets = [...f.assets];
      const movements: Movement[] = [];
      const estimates: Estimate[] = [];
      for (const l of lines) {
        let asset: Asset | undefined = l.found ? sameAsset(assets, l.found.instrument) : undefined;
        if (!asset) assets.push((asset = { id: newId(), name: l.name.trim() || l.found!.symbol, pillar: l.found ? (l.found.kind === "crypto" ? "crypto" : "stocks") : KINDS.find((k) => k.value === l.kind)!.pillar, kind: l.kind, pricing: l.found ? "market" : "manual", ...(l.found ? { instrument: l.found.instrument } : {}), createdAt: today }));
        const amount = l.found ? amountOf(l.parts) * amountOf(l.unit) : amountOf(l.put);
        movements.push({ id: newId(), assetId: asset.id, type: "buy", date, quantity: l.found ? amountOf(l.parts) : 0, amount: Math.round(amount * 100) / 100, fees: 0 });
        if (!l.found && l.worth.trim()) estimates.push({ id: newId(), assetId: asset.id, date: today, value: amountOf(l.worth) });
      }
      return { ...f, assets, movements: [...f.movements, ...movements], estimates: [...f.estimates, ...estimates] };
    });
    onClose();
    game.say(`${plural(lines.length, "placement")} sur l'île`);
  };
  return (
    <Dialog title="Tout d'un coup" onClose={onClose}>
      <SearchBox onPick={add} autoFocus />
      <button type="button" className="sombre lien" onClick={() => setLines([...lines, blank({})])}>Ajouter un bien, un livret ou autre chose</button>
      {lines.length > 0 && (
        <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
          {lines.map((l) => {
            const faults = faultsOf(l);
            const show = (key: keyof typeof faults): string | undefined => (tried && faults[key]) || undefined;
            const known = l.found && sameAsset(facts.assets, l.found.instrument);
            const home = l.kind === "home" || l.kind === "rental";
            return (
              <fieldset key={l.id} className="ligne-saisie">
                <legend className="lu">{l.name || "Nouveau placement"}</legend>
                <div className="entete" style={{ alignItems: "center" }}>
                  <p className="gras" style={{ flex: "1 1 auto" }}>{l.found ? l.name : "Un autre placement"}{l.found && <span className="doux" style={{ fontWeight: 400, fontSize: 14 }}> {l.found.symbol}</span>}</p>
                  <button type="button" className="croix" aria-label={`Retirer ${l.name || "cette ligne"}`} onClick={() => setLines(lines.filter((x) => x.id !== l.id))}>×</button>
                </div>
                {l.found ? (
                  <>
                    <div className="paire serree">
                      <Field label={l.found.kind === "crypto" ? "Combien ?" : "Nombre de parts"} inputMode="decimal" value={l.parts} onChange={(parts) => change(l.id, { parts })} placeholder="12" error={show("parts")} />
                      <Field label="Prix moyen" unit="€" inputMode="decimal" value={l.unit} onChange={(unit) => change(l.id, { unit })} placeholder="85,40" error={show("unit")} />
                    </div>
                    {known && <p className="petit">Tu as déjà {known.name} sur l'île : ça s'y ajoutera.</p>}
                  </>
                ) : (
                  <>
                    <Choices label="Sorte de placement" options={MANUAL_KINDS} value={l.kind} onChange={(kind) => change(l.id, { kind })} />
                    <Field label="Son nom" value={l.name} onChange={(name) => change(l.id, { name })} maxLength={60} placeholder={home ? "Appartement de Lyon" : "Livret, SCPI, montre…"} error={show("name")} />
                    <div className="paire serree">
                      <Field label="Ce que tu y as mis" unit="€" inputMode="decimal" value={l.put} onChange={(put) => change(l.id, { put })} error={show("put")} help={home ? "Apport et prêt déjà remboursé" : undefined} />
                      <Field label="Sa valeur aujourd'hui" unit="€" inputMode="decimal" value={l.worth} onChange={(worth) => change(l.id, { worth })} error={show("worth")} help={home ? "Prix de vente, moins le prêt restant" : "Vide si rien n'a bougé"} />
                    </div>
                  </>
                )}
              </fieldset>
            );
          })}
          <div className="champ">
            <span className="petit gras">Tu as tout ça depuis quand, à peu près ?</span>
            <Choices label="Depuis quand" options={SINCE} value={since} onChange={setSince} />
            {tried && since < 0 ? <span className="faute" role="alert">Choisis une durée, même approximative</span> : <span className="aide-champ">Ça place le début de ta courbe. Les gains, eux, partent de ton prix moyen.</span>}
          </div>
          <button type="submit" className="or lien">{lines.length > 1 ? `Ajouter ces ${lines.length} placements` : "Ajouter ce placement"}{total > 0 ? `, ${eur(total)}` : ""}</button>
        </form>
      )}
    </Dialog>
  );
}

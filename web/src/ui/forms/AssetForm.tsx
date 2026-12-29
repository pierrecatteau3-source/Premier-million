import { useEffect, useState } from "react";
import type { SearchResult } from "@shared/api";
import { formatInstrument, isIsin, parseInstrument } from "@shared/instruments";
import { api } from "@/data/api";
import { app, newId, useApp } from "@/data/app";
import { price } from "@/domain/format";
import { PILLARS, type Asset, type AssetKind, type Estimate, type Movement } from "@/domain/types";
import { game } from "../game";
import { Choices } from "../parts/Choices";
import { Dialog } from "../parts/Dialog";
import { Field } from "../parts/Field";
import { KINDS, pillarName, shortName } from "../words";
import { amountOf, dateFault, optional, positive } from "./amounts";

const KIND_NAMES = { fund: "Fonds", stock: "Action", crypto: "Crypto" } as const;
const PILLAR_OPTIONS = PILLARS.map((value, i) => ({ value, name: pillarName(i) }));
const MANUAL_KINDS = KINDS.filter((k) => !["stock", "crypto", "fund"].includes(k.value));

/** Cherche un placement coté. On attend une pause dans la frappe avant de demander au serveur. */
function useSearch(q: string): { results: SearchResult[] | null; error: string } {
  const [state, setState] = useState<{ results: SearchResult[] | null; error: string }>({ results: null, error: "" });
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) return setState({ results: null, error: "" });
    let live = true;
    const id = setTimeout(() => {
      api.search(text).then((results) => live && setState({ results, error: "" }), (e: Error) => live && setState({ results: null, error: e.message }));
    }, 350);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [q]);
  return state;
}

/** Ajouter un placement, avec son premier achat. */
export function NewAssetForm({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const today = view.ledger.today;
  const [market, setMarket] = useState(true);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<SearchResult | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AssetKind>("home");
  const [pillar, setPillar] = useState<Asset["pillar"]>("realEstate");
  const [date, setDate] = useState(today);
  const [parts, setParts] = useState("");
  const [paid, setPaid] = useState("");
  const [fees, setFees] = useState("");
  const [worth, setWorth] = useState("");
  const [tried, setTried] = useState(false);
  const { results, error } = useSearch(market && !picked ? q : "");

  const pick = (r: SearchResult): void => {
    const known = facts.assets.find((a) => a.instrument && parseInstrument(a.instrument)?.symbol === r.symbol && a.kind === r.kind);
    if (known) return game.open({ type: "movement", assetId: known.id, kind: "buy" });
    setPicked(r);
    setName(shortName(r.name));
    setPillar(r.kind === "crypto" ? "crypto" : "stocks");
  };
  const chooseKind = (value: AssetKind): void => {
    setKind(value);
    setPillar(KINDS.find((k) => k.value === value)!.pillar);
  };

  const faults = {
    name: name.trim() ? "" : "Donne-lui un nom",
    date: dateFault(date, today),
    parts: market ? positive(parts, "le nombre de parts") : "",
    paid: positive(paid, market ? "le prix payé" : "ce que tu y as mis"),
    fees: optional(fees),
    worth: market ? "" : optional(worth),
  };
  const show = (key: keyof typeof faults): string | undefined => (tried && faults[key]) || undefined;

  const save = (): void => {
    if (Object.values(faults).some(Boolean)) return setTried(true);
    const asset: Asset = { id: newId(), name: name.trim(), pillar, kind: picked?.kind ?? kind, pricing: market ? "market" : "manual", ...(picked ? { instrument: picked.instrument } : {}), createdAt: today };
    const buy: Movement = { id: newId(), assetId: asset.id, type: "buy", date, quantity: market ? amountOf(parts) : 0, amount: amountOf(paid), fees: amountOf(fees) };
    const estimate: Estimate[] = !market && worth.trim() ? [{ id: newId(), assetId: asset.id, date: today, value: amountOf(worth) }] : [];
    app.commit((f) => ({ ...f, assets: [...f.assets, asset], movements: [...f.movements, buy], estimates: [...f.estimates, ...estimate] }));
    onClose();
    game.say(`${asset.name} rejoint l'île`);
  };

  const unit = amountOf(parts) > 0 && amountOf(paid) > 0 ? `Soit ${price(amountOf(paid) / amountOf(parts))} la part.` : "Le total de l'ordre, sans les frais.";
  const home = kind === "home" || kind === "rental";
  return (
    <Dialog title="Ajouter un placement" onClose={onClose}>
      <Choices label="Genre de placement" wide options={[{ value: 1, name: "Bourse et crypto" }, { value: 0, name: "Tout le reste" }]} value={market ? 1 : 0} onChange={(v) => { setMarket(v === 1); setPicked(null); setTried(false); if (v === 0) chooseKind(kind); }} />
      {market && !picked && (
        <>
          <Field label="Cherche-le" value={q} onChange={setQ} type="search" placeholder="MSCI World, Thales, Bitcoin…" autoFocus autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" help="Un nom, un symbole ou un code ISIN. Avec l'ISIN, tu tombes juste du premier coup." error={error || undefined} />
          {results && (
            <div className="trouves" aria-live="polite">
              {results.map((r) => (
                <button key={r.instrument} type="button" className="quete" onClick={() => pick(r)}>
                  <span style={{ flex: "1 1 auto" }}><span className="gras" style={{ display: "block", lineHeight: 1.3 }}>{r.name}</span><span className="doux" style={{ display: "block", fontSize: 14 }}>{r.symbol}{r.place && r.place !== "Crypto" ? `, ${r.place}` : ""}</span></span>
                  <span className="badge">{KIND_NAMES[r.kind]}</span>
                </button>
              ))}
              {!results.length && <p className="petit">Rien à ce nom. Essaie avec le code ISIN, écrit sur la page du placement chez ton courtier.</p>}
            </div>
          )}
        </>
      )}
      {(picked || !market) && (
        <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
          {picked ? (
            <div className="entete" style={{ alignItems: "center" }}><p><span className="gras">{picked.name}</span><br /><span className="doux" style={{ fontSize: 14 }}>{picked.symbol}{picked.place && picked.place !== "Crypto" ? `, ${picked.place}` : ""}</span></p><button type="button" className="sombre choix" onClick={() => setPicked(null)}>Changer</button></div>
          ) : (
            <div className="champ"><span className="petit gras">C'est quoi ?</span><Choices label="Sorte de placement" options={MANUAL_KINDS} value={kind} onChange={chooseKind} /></div>
          )}
          <Field label="Son nom" value={name} onChange={setName} maxLength={60} error={show("name")} placeholder={home ? "Appartement de Lyon" : "Livret, SCPI, montre…"} />
          {picked?.kind === "fund" && <div className="champ"><span className="petit gras">Son pilier</span><Choices label="Pilier" options={PILLAR_OPTIONS} value={pillar} onChange={setPillar} /></div>}
          <div className="paire">
            <Field label={market ? "Date de l'achat" : "Depuis quand ?"} type="date" value={date} max={today} onChange={setDate} error={show("date")} />
            {market && <Field label="Nombre de parts" inputMode="decimal" value={parts} onChange={setParts} error={show("parts")} placeholder="2,5" />}
          </div>
          <div className="paire">
            <Field label={market ? "Prix payé" : "Ce que tu y as mis"} unit="€" inputMode="decimal" value={paid} onChange={setPaid} error={show("paid")} help={market ? unit : home ? "Ton apport et ce que tu as déjà remboursé, sans le reste du prêt." : "Ce que tu as versé au départ."} />
            {market ? <Field label="Frais" unit="€" inputMode="decimal" value={fees} onChange={setFees} error={show("fees")} placeholder="0" /> : <Field label="Sa valeur aujourd'hui" unit="€" inputMode="decimal" value={worth} onChange={setWorth} error={show("worth")} help={home ? "Son prix de vente, moins ce qu'il reste à rembourser." : "Laisse vide si elle n'a pas bougé."} />}
          </div>
          {market && <p className="petit">Tu as acheté en plusieurs fois ? Note le premier achat, tu ajouteras les autres ensuite.</p>}
          <button type="submit" className="or lien">Ajouter à l'île</button>
        </form>
      )}
    </Dialog>
  );
}

/** Renommer un placement, le changer de pilier, ou l'effacer. */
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
    app.commit((f) => ({ ...f, assets: f.assets.filter((a) => a.id !== asset.id), movements: f.movements.filter((m) => m.assetId !== asset.id), estimates: f.estimates.filter((e) => e.assetId !== asset.id) }));
    game.set({ asset: 0 });
    onClose();
    game.say(`${asset.name} a quitté l'île`);
  };
  return (
    <Dialog title="Modifier" onClose={onClose}>
      <form noValidate style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Son nom" value={name} onChange={setName} maxLength={60} error={name.trim() ? undefined : "Donne-lui un nom"} />
        <div className="champ"><span className="petit gras">Son pilier</span><Choices label="Pilier" options={PILLAR_OPTIONS} value={pillar} onChange={setPillar} /></div>
        {instrument?.kind === "equity" && <Field label="Code ISIN" value={isin} onChange={setIsin} placeholder="LU1681043599" autoCapitalize="characters" error={badIsin ? "Un ISIN a 12 caractères, comme LU1681043599" : undefined} help="Facultatif. Il permet de trouver le cours ailleurs si la première source tombe en panne." />}
        <button type="submit" className="or lien">Enregistrer</button>
      </form>
      <button type="button" className="sombre lien" onClick={() => game.open({ type: "movement", assetId: asset.id, kind: "buy" })}>Ajouter un {asset.pricing === "market" ? "achat" : "versement"}</button>
      <button type="button" className="sombre lien rouge" onClick={remove}>{sure ? `Oui, effacer ${moves > 1 ? `ses ${moves} mouvements aussi` : "aussi son mouvement"}` : "Effacer ce placement"}</button>
      {sure && <p className="petit">Si tu l'as vendu, note plutôt la vente : son histoire reste dans ta courbe.</p>}
    </Dialog>
  );
}

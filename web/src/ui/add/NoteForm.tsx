import { useState } from "react";
import type { SearchResult } from "@shared/api";
import { api } from "@/data/api";
import { app, newId, useApp } from "@/data/app";
import { sameAsset, type Added } from "@/data/imports";
import { priceNow } from "@/data/prices";
import { eur, percent, price, signed } from "@/domain/format";
import { GOLD, isGold, isNoted, kindOf, noteAsset, pillarOfListed, setMovement } from "@/domain/noted";
import { PILLARS, type Asset, type AssetKind } from "@/domain/types";
import { nav } from "../nav";
import { amountOf, dateFault, optional, positive } from "../forms/amounts";
import { Choices } from "../parts/Choices";
import { Field } from "../parts/Field";
import { useAction } from "../parts/useAction";
import { tone } from "../tool/scale";
import { nick, pillarOf, shortName } from "../words";
import { usePrice, useSearch } from "./useSearch";

/** Un nom proposé. Avec un cours, la valeur suivra toute seule. */
interface Idea {
  name: string;
  instrument?: string;
  kind?: AssetKind;
}

const SORTS: { name: string; example: string; ideas: Idea[] }[] = [
  {
    name: "Action, ETF",
    example: "MSCI World, LVMH…",
    ideas: [
      { name: "MSCI World", instrument: "equity:CW8.PA:LU1681043599", kind: "fund" },
      { name: "S&P 500", instrument: "equity:500.PA:LU1681048804", kind: "fund" },
      { name: "Nasdaq 100", instrument: "equity:ANX.PA:LU1681038243", kind: "fund" },
      { name: "Air Liquide", instrument: "equity:AI.PA:FR0000120073", kind: "stock" },
    ],
  },
  { name: "Crypto", example: "Bitcoin, Ethereum…", ideas: [["Bitcoin", "BTC"], ["Ethereum", "ETH"], ["Solana", "SOL"]].map(([name, symbol]) => ({ name: name!, instrument: `crypto:${symbol}`, kind: "crypto" })) },
  { name: "Immobilier", example: "Studio à Lille, SCPI…", ideas: [] },
  { name: "Stable", example: "Or, livret, montre…", ideas: ["Or", "Livret A", "LDDS", "Assurance vie", "Montre", "Voiture"].map((name) => ({ name })) },
];
const OPTIONS = SORTS.map((s, value) => ({ value, name: s.name }));
const MOST = 6;
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Noter à la main : un nom, ce que ça vaut, et le prix d'achat si on le connaît. */
export function NoteForm({ pillar, onAdded }: { pillar: number; onAdded: (added: Added) => void }) {
  const { facts, view } = useApp();
  const { ledger } = view;
  const { today } = ledger;
  const [sort, setSort] = useState(pillar);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<Idea | null>(null);
  const [value, setValue] = useState("");
  const [paid, setPaid] = useState("");
  /* null : le champ n'est pas demandé. Sans date, la courbe ne commence qu'aujourd'hui */
  const [date, setDate] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const { busy, error, run, fail } = useAction();

  const { example, ideas } = SORTS[sort]!;
  const known = facts.assets.find((a) => same(nick(a.name), name) || same(a.name, name)) ?? (picked?.instrument ? sameAsset(facts.assets, picked.instrument) : undefined);
  /* Déjà là : on note un achat de plus, qui s'ajoute au premier. Sa fiche reste à un geste */
  const more = !!known;
  const gold = sort === 3 && !known && isGold(name);
  const gram = usePrice(gold ? GOLD : null);
  const searching = sort < 2 && !picked && !known && !ideas.some((i) => same(i.name, name));
  const found = useSearch(searching ? name : "").filter((r) => (r.kind === "crypto") === (sort === 1)).slice(0, 4);
  const mine = facts.assets.filter((a) => pillarOf(a) === sort).map((a): Idea => ({ name: nick(a.name) }));
  const chips = [...mine, ...ideas.filter((i) => !mine.some((m) => same(m.name, i.name)))].slice(0, MOST);

  const clear = (): void => {
    setName("");
    setPicked(null);
    setValue("");
    setPaid("");
    setDate(null);
    setTried(false);
    fail("");
  };
  const choose = (idea: Idea): void => {
    clear();
    setName(idea.name);
    setPicked(idea.instrument ? idea : null);
  };
  const pick = (r: SearchResult): void => {
    setName(shortName(r.name));
    setPicked({ name: r.name, instrument: r.instrument, kind: r.kind });
  };

  const [v, p] = [amountOf(value), amountOf(paid)];
  const worth = gold ? (gram === null ? 0 : v * gram) : v;
  const cost = gold ? v * p : p;
  const faults = { name: name.trim() ? "" : "Écris un nom", value: positive(value, gold ? "le poids" : more ? "le montant" : "sa valeur"), paid: more ? "" : optional(paid), date: more || !date ? "" : dateFault(date, today) };
  const show = (key: keyof typeof faults): string | undefined => (tried && faults[key]) || undefined;

  const add = (): void => {
    if (Object.values(faults).some(Boolean)) return setTried(true);
    void run(async () => {
      if (known) {
        const each = ledger.priceAt(known, today)?.value ?? 0;
        if (known.pricing === "market" && !(each > 0)) throw new Error("Son cours n'est pas encore arrivé. Réessaie dans un instant.");
        const id = newId();
        app.commit((f) => setMovement(f, { id, assetId: known.id, type: "buy", date: today, quantity: known.pricing === "market" ? v / each : 0, amount: v, fees: 0 }));
        onAdded({ key: id, source: "hand", assetId: known.id, movementIds: [id], created: false, bought: v });
      } else {
        const idea: Idea | null = gold ? { name, instrument: GOLD, kind: "gold" } : (picked ?? ideas.find((i) => i.instrument && same(i.name, name)) ?? null);
        const quantity = !idea?.instrument ? 0 : gold ? v : v / (await priceNow(idea.instrument, api, today));
        const asset: Asset = { id: newId(), name: name.trim().slice(0, 60), pillar: sort === 0 && idea?.instrument ? pillarOfListed(idea.kind ?? "stock", idea.name) : PILLARS[sort]!, kind: idea?.kind ?? kindOf(PILLARS[sort]!, name), pricing: idea?.instrument ? "market" : "manual", ...(idea?.instrument ? { instrument: idea.instrument } : {}), createdAt: today };
        app.commit((f) => noteAsset(f, asset, { quantity, value: worth, paid: p > 0 ? cost : null, date: date || null }, app.state.view.ledger, newId));
        const movementIds = app.state.facts.movements.filter((m) => m.assetId === asset.id).map((m) => m.id);
        onAdded({ key: asset.id, source: "hand", assetId: asset.id, movementIds, created: true, bought: 0 });
      }
      nav.say(`Ajouté : ${known ? nick(known.name) : name.trim()}`);
      clear();
    });
  };

  const gain = worth > 0 && cost > 0 ? `${signed(worth - cost)} (${percent((worth - cost) / cost)})` : "";
  return (
    <form className="o-bloc o-colonne" noValidate onSubmit={(e) => { e.preventDefault(); add(); }}>
      <div className="o-plein o-fin o-large-seg"><Choices label="Sorte de placement" options={OPTIONS} value={sort} onChange={(s) => { setSort(s); clear(); }} /></div>
      {chips.length > 0 && <div className="o-idees">{chips.map((c) => <button key={c.name} type="button" className="o-bt o-pale" aria-pressed={same(c.name, name)} onClick={() => choose(c)}>{c.name}</button>)}</div>}
      <Field label="Nom" value={name} onChange={(text) => { setName(text); setPicked(null); }} placeholder={example} maxLength={60} autoComplete="off" autoCorrect="off" error={show("name")} />
      {searching && found.length > 0 && (
        <div className="o-trouves" role="group" aria-label="Avec son cours">
          {found.map((r) => <button key={r.instrument} type="button" onClick={() => pick(r)}><span className="o-coupe">{shortName(r.name)}</span><span className="o-doux o-petit o-nw">{r.symbol}</span></button>)}
        </div>
      )}
      <div className="o-montant o-deux" style={more ? { gridTemplateColumns: "1fr" } : undefined}>
        <Field label={gold ? "Poids, g" : more ? (known.pricing === "market" ? "Montant acheté, €" : "Montant versé, €") : "Valeur aujourd'hui, €"} inputMode="decimal" value={value} onChange={setValue} placeholder="0" error={show("value")} />
        {!more && <Field label={gold ? "Payé, € le gramme" : "Prix d'achat, €"} inputMode="decimal" value={paid} onChange={setPaid} placeholder="Facultatif" error={show("paid")} />}
      </div>
      {!more && (date === null ? <button type="button" className="o-lien" style={{ marginTop: -12 }} onClick={() => setDate("")}>Ajouter la date d'achat</button> : <Field label="Date d'achat" type="date" max={today} value={date} onChange={setDate} error={show("date")} />)}
      {known && isNoted(ledger, known.id) && <button type="button" className="o-lien" style={{ marginTop: -12 }} onClick={() => nav.open({ type: "noted", assetId: known.id })}>Corriger plutôt sa valeur, {eur(ledger.valueAt(known, today))} aujourd'hui</button>}
      {(gold || gain) && (
        <p className="num" style={{ display: "flex", justifyContent: "space-between", gap: "4px 14px", flexWrap: "wrap", marginTop: -4 }}>
          <span className="o-doux">{gold ? (gram === null ? "Or aujourd'hui : je cherche son cours…" : `Or aujourd'hui : ${price(gram)} le gramme${v > 0 ? `, soit ${eur(worth)}` : ""}`) : "Plus-value"}</span>
          {gain && <span className={`o-fort ${tone(worth - cost)}`}>{gain}</span>}
        </p>
      )}
      {error && <p className="o-perte" role="alert">{error}</p>}
      <button type="submit" className="o-bt o-or o-grand" disabled={busy}>{busy ? "Un instant…" : "Ajouter"}</button>
    </form>
  );
}

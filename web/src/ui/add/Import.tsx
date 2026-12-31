import { useState } from "react";
import { brokerSchema } from "@shared/api";
import { api } from "@/data/api";
import { app, newId, useApp } from "@/data/app";
import { nameAll, readFile, takeIn, takeOut, type Added, type Intake } from "@/data/imports";
import { eur, plural } from "@/domain/format";
import { isNoted, removeAsset } from "@/domain/noted";
import { nav, useNav } from "../nav";
import { Field } from "../parts/Field";
import { useAction } from "../parts/useAction";
import { Icon, ICONS } from "../tool/Icon";
import { nick, shortDate, shortName } from "../words";
import { BROKERS, brokerOf, type Broker } from "./brokers";
import { NoteForm } from "./NoteForm";
import { SourceIcon } from "./SourceIcon";

/** Ce qu'il faut savoir d'un fichier après l'avoir rangé. */
interface Report {
  faults: string[];
  short: Intake["short"];
  noted: (Intake["noted"][number] & { source: string })[];
  lost: string[];
  skipped: Map<string, number>;
}

const ACCEPT = ".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
/** Bitpanda ferme son accès par clé : d'ici là, il dépanne quand le fichier ne se lit pas. */
const KEY_ENDS = "2027-01-31";
const TILES = [...BROKERS.map((b) => ({ source: b.source, name: b.name })), { source: "other", name: "Autre" }, { source: "hand", name: "À la main" }];

function BrokerPanel({ broker, busy, onFiles }: { broker: Broker; busy: boolean; onFiles: (files: File[]) => void }) {
  return (
    <section className="o-bloc o-colonne">
      <div><h2>{broker.name}</h2><p className="o-doux" style={{ marginTop: 4, textWrap: "pretty" }}>{broker.help}</p></div>
      <label className="o-bt o-or o-grand o-choisir">
        {busy ? "Je lis ton fichier…" : "Choisir mon export"}
        <input type="file" multiple accept={ACCEPT} disabled={busy} onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; onFiles(files); }} />
      </label>
    </section>
  );
}

function OtherPanel({ onDone, onHand }: { onDone: () => void; onHand: () => void }) {
  const [name, setName] = useState("");
  const { busy, error, run, fail } = useAction();
  const ask = (): void => {
    const parsed = brokerSchema.safeParse({ name });
    if (!parsed.success) return fail("Écris juste le nom du courtier");
    void run(async () => {
      await api.askBroker(parsed.data.name);
      nav.say(`${parsed.data.name} : demande envoyée`);
      onDone();
    });
  };
  return (
    <form className="o-bloc o-colonne" noValidate onSubmit={(e) => { e.preventDefault(); ask(); }}>
      <h2>Ton courtier n'est pas là ?</h2>
      <Field label="Son nom" value={name} onChange={setName} placeholder="Boursorama, Degiro…" maxLength={40} error={error || undefined} />
      <div className="o-boutons">
        <button type="submit" className="o-bt o-or" style={{ flex: "1 1 170px" }} disabled={busy}>Demander son ajout</button>
        <button type="button" className="o-bt o-pale" style={{ flex: "1 1 170px" }} onClick={onHand}>Noter à la main</button>
      </div>
    </form>
  );
}

/** D'où viennent tes placements : on choisit, ça se range, et on reste sur la page. `first` : tout premier écran d'un compte. */
export function Import({ first = false }: { first?: boolean }) {
  const { facts, view, me } = useApp();
  const start = useNav();
  const { ledger } = view;
  const { today } = ledger;
  const [source, setSource] = useState(start.source);
  const [list, setList] = useState<Added[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const { busy, run } = useAction();
  const broker = source === null ? undefined : brokerOf(source);

  const take = (files: File[]): void => {
    if (!files.length) return;
    void run(async () => {
      const next: Report = { faults: [], short: [], noted: [], lost: [], skipped: new Map() };
      const added: Added[] = [];
      for (const file of files) {
        try {
          const parsed = await readFile(file);
          const named = (await nameAll(parsed, api.search)).map((n) => ({ ...n, found: n.found && { ...n.found, name: shortName(n.found.name) } }));
          let intake: Intake | null = null;
          app.commit((f) => {
            const taken = takeIn(f, parsed.source, named, today, newId);
            intake = taken.intake;
            return taken.facts;
          });
          app.setMeta({ imported: { ...app.state.meta.imported, [parsed.source]: today } });
          const { added: fresh, short, noted, lost } = intake as unknown as Intake;
          added.push(...fresh);
          next.short.push(...short);
          next.noted.push(...noted.map((n) => ({ ...n, source: parsed.source })));
          next.lost.push(...lost);
          for (const [why, n] of parsed.skipped) next.skipped.set(why, (next.skipped.get(why) ?? 0) + n);
        } catch (e) {
          next.faults.push(`${file.name} : ${e instanceof Error && e.message ? e.message : "illisible."}`);
        }
      }
      setList((l) => [...l, ...added]);
      const troubled = next.faults.length + next.short.length + next.noted.length + next.lost.length > 0;
      setReport(troubled || next.skipped.size > 0 ? next : null);
      if (!next.faults.length) setSource(null);
      if (!added.length && !troubled) nav.say("Rien de nouveau dans cet export");
    });
  };
  /** La note à la main laisse la place à ce que dit le fichier. */
  const replace = (n: Report["noted"][number]): void => {
    let added: Added[] = [];
    app.commit((f) => {
      const taken = takeIn(removeAsset(f, n.assetId), n.source, [n], today, newId);
      added = taken.intake.added;
      return taken.facts;
    });
    setList((l) => [...l.filter((x) => x.assetId !== n.assetId), ...added]);
    settle(n);
  };
  const settle = (n: Report["noted"][number]): void => setReport((r) => r && { ...r, noted: r.noted.filter((x) => x !== n) });
  const remove = (x: Added): void => {
    app.commit((f) => takeOut(f, x));
    setList((l) => l.filter((y) => y.key !== x.key));
  };
  const finish = (): void => {
    if (first) app.setMeta({ welcomed: true });
    nav.go("analyse");
  };

  /* Une ligne effacée depuis sa fiche quitte aussi la liste */
  const lines = list.flatMap((x) => {
    const asset = facts.assets.find((a) => a.id === x.assetId);
    return asset ? [{ x, asset, value: x.created ? ledger.valueAt(asset, today) : x.bought }] : [];
  });
  const born = new Set(lines.filter((l) => l.x.created).map((l) => l.asset.id));
  const total = lines.reduce((sum, l) => sum + (l.x.created || !born.has(l.asset.id) ? l.value : 0), 0);

  return (
    <div className="o-import">
      <div className="o-colonne o-serre">
        <div className="o-tuiles" role="group" aria-label="D'où viennent tes placements">
          {TILES.map((t) => (
            <button key={t.source} type="button" className="o-tuile" aria-pressed={source === t.source} disabled={busy} onClick={() => { setSource(source === t.source ? null : t.source); setReport(null); }}>
              <SourceIcon source={t.source} />
              {t.name}
              {list.some((x) => x.source === t.source) && <span className="o-fait" role="img" aria-label="Déjà ajouté"><Icon d={ICONS.check} size={13} width={4} /></span>}
            </button>
          ))}
        </div>
        {broker && <BrokerPanel broker={broker} busy={busy} onFiles={take} />}
        {source === "other" && <OtherPanel onDone={() => setSource(null)} onHand={() => setSource("hand")} />}
        {source === "hand" && <NoteForm pillar={start.pillar} onAdded={(x) => setList((l) => [...l, x])} />}
        {report && (
          <section className="o-colonne" style={{ gap: 10 }} aria-live="polite" aria-label="À propos de ton fichier">
            {report.faults.map((why) => (
              <div key={why} className="o-mot-doux o-faux" role="alert">
                <p>{why}</p>
                {source === "bitpanda" && today <= KEY_ENDS && <button type="button" className="o-lien" onClick={() => nav.open({ type: "bitpanda" })}>Passer par une clé Bitpanda à la place</button>}
              </div>
            ))}
            {report.short.map((s) => <p key={s.name} className="o-mot-doux o-faux">{nick(s.name)} n'est pas ajouté : il manque des achats avant le {shortDate(s.before)}. Refais l'export depuis l'ouverture du compte.</p>)}
            {report.noted.map((n) => (
              <div key={n.assetId} className="o-mot-doux">
                <p>Tu as déjà noté <b>{nick(n.name)}</b> à la main. Je garde quoi ?</p>
                <div className="o-boutons"><button type="button" className="o-bt o-or" onClick={() => replace(n)}>Le fichier</button><button type="button" className="o-bt o-pale" onClick={() => settle(n)}>Ma note</button></div>
              </div>
            ))}
            {report.lost.length > 0 && <p className="o-mot-doux">Je n'ai pas su lire : {report.lost.join(", ")}. Ajoute-les à la main.</p>}
            {report.skipped.size > 0 && (
              <details className="o-doux o-petit">
                <summary style={{ cursor: "pointer", minHeight: 32 }}>{plural([...report.skipped.values()].reduce((a, b) => a + b, 0), "ligne laissée de côté", "lignes laissées de côté")}</summary>
                <p>{[...report.skipped].map(([why, n]) => `${why}, ${plural(n, "ligne")}`).join(" ; ")}.</p>
              </details>
            )}
          </section>
        )}
      </div>

      <div className="o-colonne o-serre">
        {lines.length > 0 ? (
          <>
            <section className="o-bloc" aria-live="polite" style={{ padding: "16px 20px 8px" }}>
              <div className="o-tete" style={{ marginBottom: 6 }}><h2>Ajouté</h2><span className="num o-fort" style={{ fontSize: 19 }}>{eur(total)}</span></div>
              {lines.map(({ x, asset, value }) => (
                <div key={x.key} className="o-ligne" style={{ gap: 12, padding: "8px 0" }}>
                  <SourceIcon source={x.source} small />
                  <span className="o-coupe" style={{ flex: "1 1 auto", fontWeight: 500 }}>{nick(asset.name)}</span>
                  <span className="num o-nw o-fort">{x.created ? "" : "+"}{eur(value)}</span>
                  {x.source === "hand" && isNoted(ledger, asset.id) && <button type="button" className="o-crayon" style={{ margin: "0 -14px 0 -6px" }} aria-label={`Modifier ${nick(asset.name)}`} onClick={() => nav.open({ type: "noted", assetId: asset.id })}><Icon d={ICONS.pencil} size={17} /></button>}
                  <button type="button" className="o-crayon" style={{ marginRight: -12, marginLeft: 0 }} aria-label={`Retirer ${nick(asset.name)}`} onClick={() => remove(x)}><Icon d={ICONS.cross} size={15} width={2.6} /></button>
                </div>
              ))}
            </section>
            <button type="button" className={`o-bt o-grand o-colle ${source === null ? "o-or" : "o-pale"}`} style={{ minHeight: 54 }} disabled={busy} onClick={finish}>Voir mon analyse</button>
          </>
        ) : (
          <>
            <div className="o-vide o-large">Tes placements s'afficheront ici</div>
            {first && me?.progress && <button type="button" className="o-bt o-pale o-grand" onClick={() => nav.open({ type: "restore" })}>Reprendre ma sauvegarde</button>}
            {first && <button type="button" className="o-bt o-jaune" onClick={finish}>Je n'ai rien encore</button>}
          </>
        )}
      </div>
    </div>
  );
}

/** L'écran « Ajouter », une fois dans l'appli. */
export function Add() {
  return (
    <main className="o o-page o-moyenne">
      <h1 className="lu">Ajouter</h1>
      <Import />
    </main>
  );
}

import { useRef, useState } from "react";
import { api } from "@/data/api";
import { app, newId, useApp } from "@/data/app";
import { addPlacements, find, mergeFiles, missingBuys, placementsOf, readFile, sameAsset, SOURCES, type Found, type Parsed, type Placement } from "@/data/imports";
import { eur, plural, quantity } from "@/domain/format";
import { game } from "../game";
import { Dialog } from "../parts/Dialog";
import { useAction } from "../parts/useAction";
import { shortDate, shortName } from "../words";

interface Read {
  name: string;
  parsed: Parsed;
}
interface Row {
  key: string;
  source: string;
  placement: Placement;
  found: Found;
  take: boolean;
  /** Ce qu'il faut savoir avant d'accepter cette ligne */
  warning: string;
}

const AT_ONCE = 4;
const sumUp = ({ lines }: Placement): string => {
  const [buys, sells, incomes] = (["buy", "sell", "income"] as const).map((t) => lines.filter((l) => l.type === t));
  const held = [...buys!, ...sells!].reduce((q, l) => q + (l.type === "buy" ? l.quantity : -l.quantity), 0);
  const parts = [buys!.length && plural(buys!.length, "achat"), sells!.length && plural(sells!.length, "vente"), incomes!.length && plural(incomes!.length, "dividende")].filter(Boolean).join(", ");
  return `${parts}${held > 1e-6 ? `. Il t'en reste ${quantity(Math.round(held * 1e6) / 1e6)}` : ". Tout est vendu"}`;
};
const span = ({ lines }: Parsed): string => {
  const dates = lines.map((l) => l.date).sort();
  return `du ${shortDate(dates[0]!)} au ${shortDate(dates.at(-1)!)}`;
};
/** Le même fichier, choisi deux fois. */
const same = (a: Parsed, b: Parsed): boolean => a.source === b.source && a.lines.length === b.lines.length && a.lines[0]!.id === b.lines[0]!.id;

/** Les fichiers de tous les courtiers, d'un coup : lus ici, montrés, puis rangés si tu es d'accord. */
export function FileForm({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const [files, setFiles] = useState<Read[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [lost, setLost] = useState<string[]>([]);
  const [bad, setBad] = useState<string[]>([]);
  const names = useRef(new Map<string, Found | null>());
  const { busy, error, run } = useAction();

  /** Relit l'ensemble : chaque placement de chaque courtier, avec son nom et son cours. */
  const build = async (all: Read[]): Promise<void> => {
    const placements = mergeFiles(all.map((f) => f.parsed)).flatMap(({ source, lines }) => placementsOf(lines).map((placement) => ({ source, placement })));
    const next: Row[] = [];
    const missing: string[] = [];
    const nameOf = async (p: Placement): Promise<Found | null> => {
      const known = names.current.get(p.code);
      if (known !== undefined) return known;
      const found = await find(p, api.search);
      names.current.set(p.code, found);
      return found;
    };
    for (let i = 0; i < placements.length; i += AT_ONCE)
      for (const [{ source, placement }, found] of await Promise.all(placements.slice(i, i + AT_ONCE).map(async (p) => [p, await nameOf(p.placement)] as const))) {
        if (!found) {
          missing.push(placement.name);
          continue;
        }
        const mineIs = sameAsset(facts.assets, found.instrument);
        const mine = facts.movements.filter((m) => m.assetId === mineIs?.id);
        const seen = new Set(mine.map((m) => m.externalId));
        const fresh = placement.lines.filter((l) => !seen.has(`${source}:${l.id}`));
        const short = missingBuys(fresh, mine);
        const twice = fresh.length > 0 && mine.some((m) => m.type === "buy" && !m.externalId);
        const warning = !fresh.length
          ? "Déjà importé."
          : short
            ? `Il manque des achats avant le ${shortDate(short)}. Refais l'export depuis l'ouverture du compte.`
            : twice
              ? `Tu as déjà noté ${mineIs!.name} à la main : coche seulement si ce sont d'autres achats.`
              : "";
        const key = `${source}:${placement.code}`;
        const before = rows.find((r) => r.key === key);
        next.push({ key, source, placement, found: { ...found, name: mineIs?.name ?? shortName(found.name) }, take: before && before.warning === warning ? before.take : !warning, warning });
      }
    setFiles(all);
    setRows(next);
    setLost(missing);
  };
  const open = (list: File[]): void => {
    if (!list.length) return;
    void run(async () => {
      const good = [...files];
      const faults: string[] = [];
      for (const file of list) {
        try {
          const parsed = await readFile(file);
          if (!good.some((g) => same(g.parsed, parsed))) good.push({ name: file.name, parsed });
        } catch (e) {
          faults.push(`${file.name} : ${e instanceof Error ? e.message : "illisible."}`);
        }
      }
      setBad(faults);
      await build(good);
    });
  };
  const chosen = rows.filter((r) => r.take);
  const add = (): void => {
    if (!chosen.length) return;
    let added = 0;
    app.commit((f) =>
      [...new Set(chosen.map((r) => r.source))].reduce((all, source) => {
        const r = addPlacements(all, source, chosen.filter((x) => x.source === source), view.ledger.today, newId);
        added += r.added;
        return r.facts;
      }, f),
    );
    onClose();
    game.say(`${plural(added, "opération rangée", "opérations rangées")} sur l'île`);
  };
  const skipped = new Map<string, number>();
  for (const { parsed } of files) for (const [why, n] of parsed.skipped) skipped.set(why, (skipped.get(why) ?? 0) + n);
  const bought = chosen.reduce((s, r) => s + r.placement.lines.reduce((t, l) => t + (l.type === "buy" ? l.amount : 0), 0), 0);
  return (
    <Dialog title="Les fichiers de tes courtiers" onClose={onClose}>
      <p className="petit" style={{ marginTop: -8 }}><b>XTB</b> : dans l'historique du compte, exporte en Excel depuis l'ouverture. <b>Trade Republic</b> : dans ton profil, demande l'export des transactions en CSV.</p>
      <p className="petit">Choisis-les tous d'un coup, ou l'un après l'autre : ils s'ajoutent à la liste.</p>
      <input type="file" multiple accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" aria-label="Fichiers des courtiers" className="saisie" onChange={(e) => { const list = [...(e.target.files ?? [])]; e.target.value = ""; open(list); }} disabled={busy} />
      <p className="petit">Les fichiers sont lus sur ton appareil, ils ne sont pas envoyés. On demande seulement le nom et le cours des placements.</p>
      {busy && <p className="reponse bien" role="status">Je lis les fichiers et je cherche les noms…</p>}
      {error && <p className="reponse" role="alert">{error}</p>}
      {bad.map((why) => <p key={why} className="reponse" role="alert">{why}</p>)}
      {files.length > 0 && (
        <>
          <div className="colonne" style={{ gap: 6 }}>
            {files.map((f) => (
              <div key={f.name + f.parsed.lines[0]!.id} className="entete" style={{ alignItems: "center" }}>
                <p style={{ flex: "1 1 auto", lineHeight: 1.35 }}><span className="gras">{SOURCES[f.parsed.source]}</span>, {span(f.parsed)}</p>
                <button type="button" className="croix" aria-label={`Retirer ${f.name}`} disabled={busy} onClick={() => void run(() => build(files.filter((x) => x !== f)))}>×</button>
              </div>
            ))}
          </div>
          <div className="trouves">
            {rows.map((r) => (
              <label key={r.key} className={`quete${r.take ? " faite" : ""}`}>
                <input type="checkbox" checked={r.take} onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, take: e.target.checked } : x)))} />
                <span style={{ flex: "1 1 auto" }}>
                  <span className="gras" style={{ display: "block", lineHeight: 1.3 }}>{r.found.name} <span className="doux" style={{ fontWeight: 400, fontSize: 14 }}>{r.placement.code}</span></span>
                  <span className="petit num" style={{ display: "block", fontSize: 14 }}>{sumUp(r.placement)}</span>
                  {r.warning && <span className="petit jaune" style={{ display: "block", fontSize: 14 }}>{r.warning}</span>}
                </span>
              </label>
            ))}
          </div>
          {lost.length > 0 && <p className="petit">Je n'ai pas su lire : {lost.join(", ")}. Ajoute-les à la main.</p>}
          {skipped.size > 0 && <p className="petit">Laissé de côté : {[...skipped].map(([why, n]) => `${why}, ${plural(n, "ligne")}`).join(" ; ")}.</p>}
          <button type="button" className="or lien" disabled={!chosen.length || busy} onClick={add}>{chosen.length ? `Ajouter ${plural(chosen.length, "placement")}, ${eur(bought)} d'achats` : "Rien à ajouter"}</button>
          <p className="petit">Tu pourras refaire un export plus tard : ce qui est déjà rangé ne compte pas deux fois.</p>
        </>
      )}
    </Dialog>
  );
}

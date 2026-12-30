import { useState } from "react";
import { api } from "@/data/api";
import { app, newId, useApp } from "@/data/app";
import { addPlacements, find, missingBuys, placementsOf, readFile, sameAsset, SOURCES, type Found, type Parsed, type Placement } from "@/data/imports";
import { eur, plural, quantity } from "@/domain/format";
import { game } from "../game";
import { Dialog } from "../parts/Dialog";
import { useAction } from "../parts/useAction";
import { shortDate, shortName } from "../words";

interface Row {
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

/** Le fichier d'un courtier : lu ici, montré, puis rangé si tu es d'accord. */
export function FileForm({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [lost, setLost] = useState<string[]>([]);
  const { busy, error, run } = useAction();

  const open = (file: File | undefined): void => {
    setParsed(null);
    if (!file) return;
    void run(async () => {
      const result = await readFile(file);
      const placements = placementsOf(result.lines);
      const next: Row[] = [];
      const missing: string[] = [];
      for (let i = 0; i < placements.length; i += AT_ONCE)
        for (const [placement, found] of await Promise.all(placements.slice(i, i + AT_ONCE).map(async (p) => [p, await find(p, api.search)] as const))) {
          if (!found) {
            missing.push(placement.name);
            continue;
          }
          const same = sameAsset(facts.assets, found.instrument);
          const mine = facts.movements.filter((m) => m.assetId === same?.id);
          const seen = new Set(mine.map((m) => m.externalId));
          const fresh = placement.lines.filter((l) => !seen.has(`${result.source}:${l.id}`));
          const short = missingBuys(fresh, mine);
          const twice = fresh.length > 0 && mine.some((m) => m.type === "buy" && !m.externalId);
          const warning = !fresh.length
            ? "Déjà importé."
            : short
              ? `Il manque des achats avant le ${shortDate(short)}. Refais l'export depuis l'ouverture du compte.`
              : twice
                ? `Tu as déjà noté ${same!.name} à la main : coche seulement si ce sont d'autres achats.`
                : "";
          next.push({ placement, found: { ...found, name: same?.name ?? shortName(found.name) }, take: !warning, warning });
        }
      setRows(next);
      setLost(missing);
      setParsed(result);
    });
  };
  const chosen = rows.filter((r) => r.take);
  const add = (): void => {
    if (!parsed || !chosen.length) return;
    let added = 0;
    app.commit((f) => {
      const r = addPlacements(f, parsed.source, chosen, view.ledger.today, newId);
      added = r.added;
      return r.facts;
    });
    onClose();
    game.say(`${plural(added, "opération rangée", "opérations rangées")} sur l'île`);
  };
  const dates = parsed ? parsed.lines.map((l) => l.date).sort() : [];
  const bought = chosen.reduce((s, r) => s + r.placement.lines.reduce((t, l) => t + (l.type === "buy" ? l.amount : 0), 0), 0);
  return (
    <Dialog title="Le fichier de ton courtier" onClose={onClose}>
      <p className="petit" style={{ marginTop: -8 }}><b>XTB</b> : dans l'historique du compte, exporte en Excel depuis l'ouverture. <b>Trade Republic</b> : dans ton profil, demande l'export des transactions en CSV.</p>
      <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" aria-label="Fichier du courtier" className="saisie" onChange={(e) => open(e.target.files?.[0])} disabled={busy} />
      <p className="petit">Le fichier est lu sur ton appareil, il n'est pas envoyé. On demande seulement le nom et le cours des placements.</p>
      {busy && <p className="reponse bien" role="status">Je lis le fichier et je cherche les noms…</p>}
      {error && <p className="reponse" role="alert">{error}</p>}
      {parsed && (
        <>
          <p className="gras">{SOURCES[parsed.source]}, du {shortDate(dates[0]!)} au {shortDate(dates.at(-1)!)} : {plural(rows.length, "placement")}.</p>
          <div className="trouves">
            {rows.map((r, i) => (
              <label key={r.placement.code} className={`quete${r.take ? " faite" : ""}`}>
                <input type="checkbox" checked={r.take} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, take: e.target.checked } : x)))} />
                <span style={{ flex: "1 1 auto" }}>
                  <span className="gras" style={{ display: "block", lineHeight: 1.3 }}>{r.found.name} <span className="doux" style={{ fontWeight: 400, fontSize: 14 }}>{r.placement.code}</span></span>
                  <span className="petit num" style={{ display: "block", fontSize: 14 }}>{sumUp(r.placement)}</span>
                  {r.warning && <span className="petit jaune" style={{ display: "block", fontSize: 14 }}>{r.warning}</span>}
                </span>
              </label>
            ))}
          </div>
          {lost.length > 0 && <p className="petit">Je n'ai pas su lire : {lost.join(", ")}. Ajoute-les à la main.</p>}
          {parsed.skipped.size > 0 && <p className="petit">Laissé de côté : {[...parsed.skipped].map(([why, n]) => `${why}, ${plural(n, "ligne")}`).join(" ; ")}.</p>}
          <button type="button" className="or lien" disabled={!chosen.length} onClick={add}>{chosen.length ? `Ajouter ${plural(chosen.length, "placement")}, ${eur(bought)} d'achats` : "Rien à ajouter"}</button>
          <p className="petit">Tu pourras refaire un export plus tard : ce qui est déjà rangé ne compte pas deux fois.</p>
        </>
      )}
    </Dialog>
  );
}

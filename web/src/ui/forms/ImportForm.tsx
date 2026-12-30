import { useApp } from "@/data/app";
import { SOURCES } from "@/data/imports";
import { eur, plural } from "@/domain/format";
import type { Facts } from "@/domain/types";
import { game } from "../game";
import { Dialog } from "../parts/Dialog";

type Way = "file" | "holdings" | "bitpanda" | "restore";
const WAYS: { type: Way; name: string; text: string; first?: true }[] = [
  { type: "file", name: "Les fichiers de mes courtiers", text: "XTB et Trade Republic, tous d'un coup. Achats, ventes et dividendes." },
  { type: "bitpanda", name: "BitPanda", text: "Tes cryptos, avec une clé en lecture seule." },
  { type: "holdings", name: "À la main, tout d'un coup", text: "Une ligne par placement : son nom, combien tu en as, le prix moyen. Immobilier et livrets aussi." },
  { type: "restore", name: "Une sauvegarde Premier Million", text: "Le fichier gardé sur ton ancien appareil.", first: true },
];

const NAMES: Record<string, string> = { ...SOURCES, bitpanda: "BitPanda" };
/** Ce qui est déjà sur l'île, selon d'où ça vient : combien de placements, combien d'opérations. */
function bySource({ movements }: Facts): { name: string; assets: number; moves: number }[] {
  const all = new Map<string, { assets: Set<string>; moves: number }>();
  for (const m of movements) {
    const name = NAMES[m.externalId?.split(":")[0] ?? ""] ?? "À la main";
    const one = all.get(name) ?? { assets: new Set<string>(), moves: 0 };
    one.assets.add(m.assetId);
    one.moves++;
    all.set(name, one);
  }
  return [...all].map(([name, { assets, moves }]) => ({ name, assets: assets.size, moves }));
}

/** Tout ce qu'on possède déjà, d'où que ça vienne. On revient ici après chaque ajout, jusqu'à avoir tout mis. */
export function ImportForm({ onClose }: { onClose: () => void }) {
  const { facts, view } = useApp();
  const there = bySource(facts);
  return (
    <Dialog title="Ajoute ce que tu as déjà" onClose={onClose}>
      <p className="petit" style={{ marginTop: -8 }}>Mets tout ce que tu veux, dans l'ordre que tu veux : tu reviens ici après chaque ajout. Rien de tout ça n'est enregistré chez nous.</p>
      {there.length > 0 && (
        <div className="reponse bien" role="status">
          <p className="gras">Déjà sur ton île : {eur(view.context.value)}</p>
          {there.map((s) => <p key={s.name} className="num" style={{ marginTop: 2 }}>{s.name} : {plural(s.assets, "placement")}, {plural(s.moves, "opération")}</p>)}
        </div>
      )}
      <div className="colonne">
        {WAYS.filter((w) => !w.first || !facts.assets.length).map((w) => (
          <button key={w.type} type="button" className="quete" style={{ padding: "14px 16px" }} onClick={() => game.open({ type: w.type, back: true })}>
            <span><span className="jeu" style={{ display: "block", fontSize: 19, lineHeight: 1.2 }}>{w.name}</span><span className="petit" style={{ display: "block", marginTop: 3 }}>{w.text}</span></span>
          </button>
        ))}
      </div>
      {there.length > 0 && <button type="button" className="or lien" onClick={onClose}>J'ai tout mis</button>}
    </Dialog>
  );
}

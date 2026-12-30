import { game, type DialogState } from "../game";
import { Dialog } from "../parts/Dialog";

const WAYS: { type: Exclude<DialogState["type"], "asset" | "movement" | "estimate">; name: string; text: string }[] = [
  { type: "file", name: "Le fichier de mon courtier", text: "XTB ou Trade Republic. Achats, ventes et dividendes d'un coup." },
  { type: "holdings", name: "À la main, tout d'un coup", text: "Une ligne par placement : son nom, combien tu en as, le prix moyen. Immobilier et livrets aussi." },
  { type: "bitpanda", name: "BitPanda", text: "Tes cryptos, avec une clé en lecture seule." },
  { type: "restore", name: "Une sauvegarde Premier Million", text: "Le fichier gardé sur ton ancien appareil." },
];

/** Tout ce qu'on possède déjà, par le chemin le plus court. */
export function ImportForm({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Ajoute ce que tu as déjà" onClose={onClose}>
      <p className="petit" style={{ marginTop: -8 }}>Tu peux en utiliser plusieurs, l'un après l'autre. Rien de tout ça n'est enregistré chez nous.</p>
      <div className="colonne">
        {WAYS.map((w) => (
          <button key={w.type} type="button" className="quete" style={{ padding: "14px 16px" }} onClick={() => game.open({ type: w.type })}>
            <span><span className="jeu" style={{ display: "block", fontSize: 19, lineHeight: 1.2 }}>{w.name}</span><span className="petit" style={{ display: "block", marginTop: 3 }}>{w.text}</span></span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}

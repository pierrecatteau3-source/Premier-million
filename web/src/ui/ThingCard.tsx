import { useApp } from "@/data/app";
import { status } from "@/domain/achievements";
import { isOpen } from "@/domain/unlocks";
import { OBJETS, SUCCES } from "@/engine";
import { game, THEATRE, useGame } from "./game";
import { Gauge } from "./parts/Gauge";
import { thingState, whereName } from "./things";

/** D'où vient un objet, et ce qu'on peut en faire. */
type Props = {
  n: number;
  /** Dans la liste des objets, derrière le rideau */
  board?: boolean;
};

export function ThingCard({ n, board = false }: Props) {
  const { facts, view } = useApp();
  const { trying } = useGame();
  const o = OBJETS[n]!;
  const success = SUCCES[n]!;
  const t = thingState(n, facts, trying);
  const st = status(o.id, view.context);
  const here = o.ile === THEATRE;
  const open = isOpen(facts.progress.marks, o.ile);
  const previewing = trying === n;
  return (
    <>
      {!t.secret && o.dit && <p style={{ margin: board ? "5px 0 0" : "13px 0 0", lineHeight: 1.4, color: "#f0dfba", textWrap: "pretty" }}>{o.dit}</p>}
      <p className="petit" style={{ marginTop: 9 }}>
        {t.secret ? <>« {success.i![0]} » Trouve le succès secret, et tu sauras.</> : t.owned ? <>Gagné avec le succès « {success.nom} ».</> : <>À gagner avec le succès « {success.nom} ». {success.dit}.</>}
      </p>
      {!t.secret && !t.owned && st.part > 0.005 && <div style={{ marginTop: 13 }}><Gauge part={st.part} /></div>}
      {!t.secret && !t.owned && st.text && <p className="num petit" style={{ marginTop: 8 }}>{st.text}</p>}
      <div className="gestes">
        {t.owned && <button type="button" className={`lien ${t.worn ? "sombre" : "or"}`} aria-pressed={t.worn} onClick={() => game.tryOn(n)}>{t.worn ? "Retirer" : t.isDecor ? `Poser sur ${whereName(n)}` : "Mettre"}</button>}
        {t.owned && t.worn && t.isDecor && !here && open && <button type="button" className="or lien" onClick={(e) => { game.closeBoard(); game.goTo(o.ile, e); }}>Aller voir</button>}
        {!t.owned && !t.secret && open && <button type="button" className="sombre lien" aria-pressed={previewing} onClick={(e) => { if (!here) game.closeBoard(); game.preview(n, e); }}>{previewing ? "Arrêter l'aperçu" : t.isDecor && !here ? "Voir un aperçu sur l'île" : t.isDecor ? "Voir un aperçu" : "Essayer"}</button>}
        {board && here && ((t.owned && t.worn) || previewing) && <button type="button" className="or lien" onClick={() => game.closeBoard()}>Voir sur scène</button>}
      </div>
    </>
  );
}

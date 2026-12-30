import type { CSSProperties } from "react";
import { OBJETS, SUCCES } from "@/engine";
import { useGame } from "./game";
import { Medal } from "./parts/Medal";
import { ThingImage } from "./parts/ThingImage";

/** Un succès gagné, en haut de l'écran. */
export function Toast() {
  const { toast } = useGame();
  if (toast < 0) return null;
  return (
    <div className="gain panneau" role="status" key={toast}>
      <span aria-hidden="true" style={{ "--t": "68px", flex: "none" } as CSSProperties}><Medal n={toast} won /></span>
      <div>
        <p className="vert gras" style={{ fontSize: 15, lineHeight: 1.3 }}>Succès gagné</p>
        <p className="jeu t21" style={{ marginTop: 2 }}>{SUCCES[toast]!.nom}</p>
        <p className="petit" style={{ marginTop: 3 }}>Ton objet : {OBJETS[toast]!.nom}</p>
      </div>
      <span style={{ marginLeft: "auto" }}><ThingImage n={toast} size={64} /></span>
    </div>
  );
}

/** Une fête, en bas de la scène. */
export function Party() {
  const { party } = useGame();
  if (!party) return null;
  return (
    <div className="annonce" role="status">
      <div className="jeu" style={{ fontSize: "clamp(40px, 5.4vw, 76px)", lineHeight: 1, color: "#f8dd8c", textShadow: "0 3px 0 #c8943a, 0 6px 0 #7d5a1f" }}>{party.title}</div>
      <div className="jeu" style={{ marginTop: 16, fontSize: 22 }}>{party.text}</div>
    </div>
  );
}

export function Bubble() {
  const { bubble, story, party } = useGame();
  /* Quand Pio raconte, sa bande prend déjà le bas de l'écran */
  return bubble && !story ? <div className={`bulle or${party ? " haute" : ""}`} role="status">{bubble}</div> : null;
}

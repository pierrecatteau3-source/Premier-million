import type { ReactNode } from "react";
import { isIos } from "./device";

/** Les trois gestes pour poser l'appli sur l'écran d'accueil. */
export function InstallGuide() {
  const steps: ReactNode[] = isIos()
    ? ["Ouvre cette page dans Safari.", <>Touche le bouton <b>Partager</b>, le carré avec une flèche vers le haut.</>, <>Choisis <b>Sur l'écran d'accueil</b>, puis <b>Ajouter</b>.</>, "Ouvre l'appli depuis ton écran d'accueil, et connecte-toi dedans."]
    : ["Ouvre le menu de ton navigateur.", <>Choisis <b>Installer l'application</b> ou <b>Ajouter à l'écran d'accueil</b>.</>, "Ouvre l'appli depuis ton écran d'accueil."];
  return (
    <ol className="etapes">
      {steps.map((s, i) => <li key={i}><span className="rond" aria-hidden="true">{i + 1}</span><span>{s}</span></li>)}
    </ol>
  );
}

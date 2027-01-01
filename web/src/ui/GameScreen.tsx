import { useApp } from "@/data/app";
import { ILES } from "@/engine/catalogue";
import { MONDES } from "@/engine/mondes-liste";
import { game, useGame } from "./game";
import { Groups } from "./Groups";
import { Head } from "./islands/Head";
import { IslandBar } from "./islands/IslandBar";
import { Panels } from "./islands/Panels";
import "./islands/islands.css";
import { Journal } from "./Journal";
import { useNav } from "./nav";
import { Party, Toast } from "./Overlays";
import { Dialog } from "./parts/Dialog";
import { Stage, WalkHint } from "./Stage";

/** Les îles. Tout le jeu tient dans un écran : l'île, et ce qu'on y touche. */
export function GameScreen() {
  const s = useGame();
  const { arriving } = useNav();
  const { offline, facts } = useApp();
  const { id } = game.world();
  const quiet = arriving || s.traveling || s.film || !!s.veil;
  const pose = arriving ? "route attente" : s.film ? "route film" : s.map ? "archi" : s.traveling || s.veil ? "route" : "pose3";
  const name = s.map ? "Ton archipel" : s.guest ? `Chez ${s.guest.pseudo}` : ILES[s.island]!.nom;
  return (
    <>
      <div className={`app jeu-entier iles sur-${id}${s.storm ? " gros-temps" : ""}`}>
        <main className={pose}>
          <section className="scene" aria-label={name}>
            <h1 className="lu">{name}</h1>
            <div className={`ciel monde-${id}`} />
            <Stage />
            {!quiet && !s.planting && <Head />}
            {!quiet && !s.map && <Panels />}
            {!quiet && !s.planting && !s.guest && !game.nobody && <IslandBar />}
            {!quiet && !s.planting && !s.map && !s.panel && !s.guest && !s.flat && !("marche" in facts.progress.marks) && <WalkHint />}
            {s.film && <button type="button" className="passer-film sombre jeu" onClick={() => game.skipFilm()}>Passer</button>}
            <div className={`rideau-monde monde-${s.veil ?? id}${s.veil ? " tendu" : ""}`} aria-hidden={!s.veil}><p className="jeu">{MONDES[s.veil ?? id].nom}</p></div>
            <Toast />
            {s.book && <Journal />}
            <Party />
            {offline && !arriving && <p className="hors-ligne petit" role="status">Pas de réseau. Derniers cours connus.</p>}
          </section>
        </main>
      </div>
      {s.groups && <div className="app o-fenetres"><Dialog wide title="Tes groupes" onClose={() => game.set({ groups: false })}><Groups /></Dialog></div>}
    </>
  );
}

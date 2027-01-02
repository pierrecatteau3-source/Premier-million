import { useApp } from "@/data/app";
import { ILES } from "@/engine/catalogue";
import { MONDES, type Palier } from "@/engine/mondes-liste";
import { game, useGame } from "./game";
import { Groups } from "./Groups";
import { DebtForm } from "./forms/DebtForm";
import { ChapterFilm } from "./islands/ChapterFilm";
import { Bubble } from "./islands/Bubble";
import { DuelFilm } from "./islands/DuelFilm";
import { Gala } from "./islands/Gala";
import { Head } from "./islands/Head";
import { IslandBar } from "./islands/IslandBar";
import { Panels } from "./islands/Panels";
import "./islands/islands.css";
import "./islands/arena.css";
import { Journal } from "./Journal";
import { useNav } from "./nav";
import { Party, Toast } from "./Overlays";
import { Dialog } from "./parts/Dialog";
import { Stage, WalkHint } from "./Stage";

/** Sur un décor clair ou chargé, le titre prend un contour. */
const BRIGHT = ["oasis", "banquise", "or"];
const themeOf = ({ id, niveau }: Palier): string => `sur-${id} niv-${niveau}${niveau || BRIGHT.includes(id) ? " contour" : ""}`;

/** Les îles. Tout le jeu tient dans un écran : l'île, et ce qu'on y touche. */
export function GameScreen() {
  const s = useGame();
  const { arriving } = useNav();
  const { offline, facts } = useApp();
  const world = game.world();
  const arrival = s.veil ?? world;
  const quiet = arriving || s.traveling || s.film || !!s.veil || !!s.chapter || !!s.duel || !!s.gala;
  const pose = arriving ? "route attente" : s.film || s.chapter ? "route film" : s.map ? "archi" : s.traveling || s.veil ? "route" : "pose3";
  const name = s.map ? "Ton archipel" : s.guest ? `Chez ${s.guest.pseudo}` : ILES[s.island]!.nom;
  return (
    <>
      <div className={`app jeu-entier iles ${themeOf(world)}`}>
        <main className={pose}>
          <section className="scene" aria-label={name}>
            <h1 className="lu">{name}</h1>
            <div className={`ciel monde-${world.id} niv-${world.niveau}`} />
            <Stage />
            {!quiet && !s.planting && <Head />}
            {!quiet && !s.map && <Panels />}
            {!quiet && !s.planting && !s.map && !s.guest && <Bubble />}
            {!quiet && !s.planting && !s.guest && !game.nobody && <IslandBar />}
            {!quiet && !s.planting && !s.map && !s.panel && !s.guest && !s.flat && !("marche" in facts.progress.marks) && <WalkHint />}
            {s.film && <button type="button" className="passer-film sombre jeu" onClick={() => game.skipFilm()}>Passer</button>}
            <div className={`rideau-monde monde-${arrival.id} niv-${arrival.niveau}${s.veil ? " tendu" : ""}`} aria-hidden={!s.veil}><p className="jeu">{MONDES[arrival.id].nom}<small>{MONDES[arrival.id].etapes[arrival.niveau]}</small></p></div>
            <ChapterFilm />
            <DuelFilm />
            <Gala />
            <Toast />
            {s.book && <Journal page={s.book} />}
            <Party />
            {offline && !arriving && <p className="hors-ligne petit" role="status">Pas de réseau. Derniers cours connus.</p>}
          </section>
        </main>
      </div>
      {s.groups && <div className="app o-fenetres"><Dialog wide title="Tes groupes" onClose={() => game.set({ groups: false })}><Groups /></Dialog></div>}
      {s.owing && <div className="app o-fenetres"><DebtForm onClose={() => game.set({ owing: false })} /></div>}
    </>
  );
}

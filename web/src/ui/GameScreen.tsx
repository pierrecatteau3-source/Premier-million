import { useApp } from "@/data/app";
import { ANALYSE, OBJETS, SUCCES, VOLCAN } from "@/engine";
import { Boards } from "./Boards";
import { Dialogs } from "./Dialogs";
import { game, HOME, SETTINGS, THEATRE, useGame, WEALTH } from "./game";
import { BackToReal, useVerdict } from "./islands/AnalysisIsland";
import { FirstStep, homeHead } from "./islands/HomeIsland";
import { settingsHead } from "./islands/SettingsIsland";
import { MyThings } from "./islands/TheatreIsland";
import { wealthHead } from "./islands/WealthIsland";
import { Journal } from "./Journal";
import { Bubble, Party, Toast } from "./Overlays";
import { Panel } from "./Panel";
import { Stage } from "./Stage";
import { Story } from "./Story";
import { Total } from "./Total";

const SKY = {
  day: "linear-gradient(#1a120b 0%, #3a2412 46%, #8a4f20 78%, #d08a3a 100%)",
  storm: "linear-gradient(#0b0908 0%, #1c1512 45%, #3a2a22 80%, #5a4030 100%)",
  future: "linear-gradient(#2a1a0c 0%, #7a4a1c 42%, #c98630 78%, #e6b04e 100%)",
};
const NAMES = ["Accueil", "Patrimoine", "Analyse de patrimoine", "Le théâtre de Pio", "Réglages", "Volcan"];

/** Le titre de l'île : son nom, un grand chiffre, une phrase. */
function Head() {
  const app = useApp();
  const { island, storm } = useGame();
  const verdict = useVerdict();
  const { unlocked } = app.facts.progress;
  const won = SUCCES.filter((q) => q.id in unlocked).length;
  const things = OBJETS.filter((o) => o.id in unlocked).length;
  const head =
    island === HOME ? homeHead(app)
    : island === WEALTH ? wealthHead(app)
    : island === THEATRE ? { big: `${things} sur ${OBJETS.length}`, verdict: "Un succès gagné, un objet gagné.", legend: "Un socle par emplacement, de la tête au copain. Touche-en un pour habiller Pio." }
    : island === SETTINGS ? settingsHead(app)
    : island === VOLCAN ? { big: `${won} sur ${SUCCES.length}`, verdict: "Complète une catégorie, et un œuf arrive dans son nid.", legend: "Touche un nid pour voir ses succès. Et si tu oses, touche le volcan." }
    : { big: <Total value={game.simulate().left} />, verdict, legend: app.view.context.value > 0 ? (storm ? "Un scénario pour voir : actions −30 %, crypto −60 %, immobilier −5 %." : "Touche la grande pancarte, un quartier, ou le nuage noir si tu oses.") : "Chaque placement que tu ajoutes construit un bâtiment dans son quartier." };
  return (
    <div className="titre">
      <h1 tabIndex={-1} ref={game.title as React.RefObject<HTMLHeadingElement>}>{NAMES[island]}</h1>
      <div className="tresor jeu num">{head.big}</div>
      <p className="verdict jeu">{head.verdict}</p>
      <p className="legende-titre">{head.legend}</p>
      {island === ANALYSE && <BackToReal />}
    </div>
  );
}

/** Tout le jeu tient dans un écran : l'île, et ce qu'on y touche. */
export function GameScreen() {
  const s = useGame();
  const { offline } = useApp();
  const pose = s.waiting ? "route attente" : s.film ? "route film" : s.map ? "archi" : s.traveling ? "route" : "pose3";
  /* Le chiffre de l'île change sous les yeux : il reste affiché, même sur un petit écran */
  const figure = s.island === ANALYSE && (s.spot === "machine" || s.spot === "nuage" || s.trials.some(Boolean));
  return (
    <div className="app jeu-entier">
      <main className={`${pose}${s.story ? " raconte" : ""}${s.spot ? " fiche-ouverte" : ""}${figure ? " chiffre" : ""}`}>
        <section className="scene" aria-label={s.map ? "Ton archipel" : NAMES[s.island]}>
          <div className="ciel" style={{ background: SKY.day }} />
          <div className="ciel" style={{ background: SKY.storm, opacity: s.storm ? 1 : 0 }} />
          <div className="ciel" style={{ background: SKY.future, opacity: !s.storm && s.time ? 0.35 + s.time * 0.13 : 0 }} />
          <Stage />
          {s.map && !s.story && <div className="enseigne"><h1 className="jeu" tabIndex={-1} ref={game.sign as React.RefObject<HTMLHeadingElement>}>Ton archipel</h1><p>Touche une île pour t'y rendre.</p></div>}
          {s.waiting && <div className="arrivee" role="status"><p className="jeu">Premier Million</p><p>Les îles arrivent.</p><i /></div>}
          <button type="button" className="archipel sombre" onClick={(e) => game.showMap(e)}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11h18l-4 5-5 5-5-5z" /><path d="M8 11c0-3.500 1.500-7 4-7s4 3.500 4 7" /></svg>
            <span className="jeu">Toutes les îles</span>
          </button>
          <Head />
          {!s.map && !s.traveling && !s.story && !s.spot && (s.island === HOME ? <FirstStep /> : s.island === THEATRE ? <MyThings /> : null)}
          {!s.story && <Panel />}
          <button type="button" className="entiere jeu sombre" onClick={() => game.wholeIsland()}>Voir l'île entière</button>
          <Story />
          {s.film && <button type="button" className="passer-film sombre jeu" onClick={() => game.skipFilm()}>Passer</button>}
          <Toast />
          {s.book && <Journal />}
          <Party />
          {offline && !s.waiting && <p className="hors-ligne petit" role="status">Pas de réseau. Derniers cours connus.</p>}
        </section>
      </main>
      <Boards />
      <Dialogs />
      <Bubble />
    </div>
  );
}

import { useApp } from "@/data/app";
import { eur } from "@/domain/format";
import { ANALYSE, OBJETS, SUCCES, VOLCAN } from "@/engine";
import { Dialogs } from "./Dialogs";
import { game, HOME, SETTINGS, THEATRE, useGame, WEALTH } from "./game";
import { Groups } from "./Groups";
import { AnalysisDetails, AnalysisIsland, TimeTravel, useVerdict } from "./islands/AnalysisIsland";
import { HomeGreeting, homeHead, HomeIsland } from "./islands/HomeIsland";
import { SettingsDetails, settingsHead, SettingsIsland } from "./islands/SettingsIsland";
import { TheatreDetails, TheatreIsland } from "./islands/TheatreIsland";
import { VolcanoDetails, VolcanoIsland } from "./islands/VolcanoIsland";
import { WealthDetails, wealthHead, WealthIsland } from "./islands/WealthIsland";
import { Journal } from "./Journal";
import { Bubble, Party, Toast } from "./Overlays";
import { Pio } from "./Pio";
import { Stage } from "./Stage";
import { Total } from "./Total";

const SKY = {
  day: "linear-gradient(#1a120b 0%, #3a2412 46%, #8a4f20 78%, #d08a3a 100%)",
  storm: "linear-gradient(#0b0908 0%, #1c1512 45%, #3a2a22 80%, #5a4030 100%)",
  future: "linear-gradient(#2a1a0c 0%, #7a4a1c 42%, #c98630 78%, #e6b04e 100%)",
};
const NAMES = ["Accueil", "Patrimoine", "Analyse de patrimoine", "Le théâtre de Pio", "Réglages", "Volcan"];
const PROJECTIONS = "Les projections supposent 5 % d'épargne en plus chaque année et 8 % de rendement par an, sans garantie.";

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
    : island === THEATRE ? { big: `${things} sur ${OBJETS.length}`, verdict: "Un succès gagné, un objet gagné.", legend: "Touche un objet pour l'essayer. Pio garde ce que tu lui mets." }
    : island === SETTINGS ? settingsHead(app)
    : island === VOLCAN ? { big: `${won} sur ${SUCCES.length}`, verdict: "Complète une catégorie, et un œuf arrive dans son nid.", legend: "Touche un nid pour voir ses succès. Et si tu oses, touche le volcan." }
    : { big: <Total value={game.simulate().left} />, verdict, legend: app.view.context.value > 0 ? (storm ? "Touche encore le nuage noir pour calmer le ciel." : "Fais tourner l'île, touche un quartier. Et si tu oses, touche le nuage noir.") : "Chaque placement que tu ajoutes construit un bâtiment dans son quartier." };
  return (
    <div className="titre">
      <h1 tabIndex={-1} ref={game.title as React.RefObject<HTMLHeadingElement>}>{NAMES[island]}</h1>
      <div className="tresor jeu num">{head.big}</div>
      <p className="verdict jeu">{head.verdict}</p>
      <p className="legende-titre">{head.legend}</p>
      {island === ANALYSE && <><p className="aide legende-titre" style={{ marginTop: 8 }}>Ctrl + molette pour zoomer.</p><p className="doigts legende-titre" style={{ marginTop: 8 }}>Écarte deux doigts pour zoomer, pince pour voir toutes les îles.</p></>}
    </div>
  );
}

function Panels() {
  switch (useGame().island) {
    case HOME: return <><HomeIsland /><HomeGreeting /></>;
    case WEALTH: return <WealthIsland />;
    case ANALYSE: return <><AnalysisIsland /><TimeTravel /></>;
    case THEATRE: return <TheatreIsland />;
    case SETTINGS: return <SettingsIsland />;
    default: return <VolcanoIsland />;
  }
}

function Details() {
  switch (useGame().island) {
    case HOME: return <Groups />;
    case WEALTH: return <WealthDetails />;
    case ANALYSE: return <><Pio /><AnalysisDetails /></>;
    case THEATRE: return <TheatreDetails />;
    case SETTINGS: return <SettingsDetails />;
    default: return <VolcanoDetails />;
  }
}

function Note() {
  const { emergencyFund } = useApp().facts.profile;
  const { island } = useGame();
  if (island === THEATRE || island === VOLCAN) return null;
  const aside = emergencyFund > 0 ? ` Tes ${eur(emergencyFund)} de côté sont comptés à part.` : "";
  return (
    <p style={{ fontSize: 14, color: "#b9a27f", maxWidth: "90ch" }}>
      {island === ANALYSE ? "La tempête est un scénario fictif : actions −30 %, crypto −60 %, immobilier −5 %. " : ""}
      {PROJECTIONS}{aside} Ce ne sont pas des conseils d'investissement.
    </p>
  );
}

/** Tout le jeu : la scène en 3D, les panneaux posés dessus, et les détails en dessous. */
export function GameScreen() {
  const s = useGame();
  const { offline } = useApp();
  const pose = s.waiting ? "route attente" : s.map ? "archi" : s.traveling ? "route" : "pose3";
  return (
    <div className="app jeu-entier">
      <main className={pose} style={{ flex: "999 1 560px", minWidth: 0 }}>
        <section className="scene" aria-label={s.map ? "Ton archipel" : NAMES[s.island]}>
          <div className="ciel" style={{ background: SKY.day }} />
          <div className="ciel" style={{ background: SKY.storm, opacity: s.storm ? 1 : 0 }} />
          <div className="ciel" style={{ background: SKY.future, opacity: !s.storm && s.time ? 0.35 + s.time * 0.13 : 0 }} />
          <Stage />
          {s.map && <div className="enseigne"><h1 className="jeu" tabIndex={-1} ref={game.sign as React.RefObject<HTMLHeadingElement>}>Ton archipel</h1><p>Touche une île pour t'y rendre.</p></div>}
          {s.waiting && <div className="arrivee" role="status"><p className="jeu">Premier Million</p><p>Les îles arrivent.</p><i /></div>}
          <button type="button" className="archipel sombre" onClick={(e) => game.showMap(e)}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11h18l-4 5-5 5-5-5z" /><path d="M8 11c0-3.500 1.500-7 4-7s4 3.500 4 7" /></svg>
            <span className="jeu">Toutes les îles</span>
          </button>
          <button type="button" className="entiere jeu sombre" onClick={() => game.wholeIsland()}>Voir l'île entière</button>
          <Head />
          <Panels />
          <Toast />
          {s.book && <Journal />}
          <Party />
        </section>
        {!s.map && (
          <div className="dessous">
            {offline && <p className="petit" role="status">Pas de réseau. Tout marche, avec les derniers cours connus.</p>}
            <Details />
            <Note />
          </div>
        )}
      </main>
      <Dialogs />
      <Bubble />
    </div>
  );
}

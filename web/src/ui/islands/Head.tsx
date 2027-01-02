import { useEffect, useMemo } from "react";
import { app, useApp } from "@/data/app";
import { isAwake } from "@/domain/achievements";
import { recentNeeds, result } from "@/domain/evolution";
import { about, eur, percent, plural, signed } from "@/domain/format";
import { afterStorm, grow, YEARS } from "@/domain/future";
import { SUCCES, VOLCAN } from "@/engine/catalogue";
import { game, HOME, nameOf, SIMULATION, THEATRE, useGame } from "../game";
import { useWaiting } from "../betList";
import { nav } from "../nav";
import { baseOf } from "./base";
import { winsToWake } from "./Medals";
import { worldName } from "../words";

/** Le total, et ce qu'il a fait : depuis le début, et aujourd'hui. */
function HomeHead() {
  const { facts, view, loadingRecent } = useApp();
  const { ledger } = view;
  const calls = useWaiting();
  useEffect(() => void app.updateRecent(recentNeeds(ledger)), [ledger]);
  const [day, all] = useMemo(() => [result(ledger, "day", Date.now()), result(ledger, "all", Date.now())], [ledger]);
  /* Sans prix d'achat, dire « +0 % depuis le début » serait faux */
  const since = ledger.assets.every((a) => a.costUnknown) ? null : (all?.ratio ?? null);
  return (
    <>
      <p className="surtitre">Ton total</p>
      <div className="tresor jeu num">{eur(view.context.wealth)}</div>
      {facts.movements.length ? (
        <dl className="bilan">
          {since !== null && <div><dd className={`jeu num${since < 0 ? " baisse" : ""}`}>{percent(since)}</dd><dt>depuis le début</dt></div>}
          {day && <div><dd className={`jeu num${Math.round(day.gain) < 0 ? " baisse" : ""}`}>{loadingRecent ? "…" : signed(day.gain)}</dd><dt>aujourd'hui</dt></div>}
        </dl>
      ) : <p className="verdict jeu">Ajoute ton premier placement, et ta montagne se couvre de drapeaux.</p>}
      <div className="boutons">
        {!facts.movements.length && <button type="button" className="or choix" onClick={() => nav.go("add")}>Ajouter mes placements</button>}
        <button type="button" className={`choix ${calls ? "or" : "sombre"}`} onClick={() => game.open("camp", 0, "camp")}>{calls > 1 ? `${calls} défis t'attendent` : calls ? "Un défi t'attend" : "Les défis"}</button>
      </div>
    </>
  );
}

function TheatreHead() {
  return (
    <>
      <div className="tresor jeu">{nameOf(useApp().facts.progress)}</div>
      <p className="verdict jeu">Touche un objet, il le met.</p>
      <div className="boutons"><button type="button" className="or choix" onClick={() => game.open("wardrobe")}>L'habiller</button><button type="button" className="sombre choix" onClick={() => game.open("face")}>Changer son visage</button></div>
    </>
  );
}

function SimulationHead() {
  const { storm, time } = useGame();
  const { facts, view } = useApp();
  const { pillars, wealth } = view.context;
  return (
    <>
      <p className="surtitre">{storm ? "Pendant la tempête" : time ? `Dans ${YEARS[time]} ans, à peu près` : "Aujourd'hui"}</p>
      <div className="tresor jeu num">{storm ? eur(afterStorm(pillars) + facts.profile.emergencyFund) : time ? about(grow(baseOf(facts, view), YEARS[time]!)) : eur(wealth)}</div>
      <div className="boutons"><button type="button" className="sombre choix" onClick={() => game.open("time")}>Voyager dans le temps</button><button type="button" className="sombre choix" onClick={() => game.open("whatIf")}>Et si…</button><button type="button" className="sombre choix" onClick={() => game.open("storm")}>Tempête</button></div>
    </>
  );
}

function VolcanoHead() {
  const { progress } = useApp().facts;
  const awake = isAwake(progress);
  return (
    <>
      <div className="tresor jeu num">{SUCCES.filter((q) => q.id in progress.unlocked).length} sur {SUCCES.length}</div>
      <p className="verdict jeu">{awake ? "Touche une médaille pour savoir comment la gagner." : `Le volcan dort. Encore ${winsToWake(progress.unlocked)} succès pour le réveiller.`}</p>
      {awake && <div className="boutons"><button type="button" className="or choix" onClick={() => game.watch()}>Voir l'éruption</button></div>}
    </>
  );
}

function GuestHead() {
  const { pseudo, progress } = useGame().guest!;
  const { flags } = progress.look;
  return (
    <>
      <p className="surtitre">Tu es chez</p>
      <div className="tresor jeu">{pseudo}</div>
      <p className="verdict jeu">{flags === null ? `Niveau ${progress.level}` : flags ? `${worldName(flags)}. ${flags > 1 ? `${plural(flags, "drapeau", "drapeaux")} plantés` : "Premier drapeau planté"}` : "Au pied de la montagne"}</p>
      <div className="boutons"><button type="button" className="or choix" onClick={() => game.visit(null)}>Rentrer chez toi</button></div>
    </>
  );
}

const HEADS: Record<number, () => React.ReactNode> = { [HOME]: () => <HomeHead />, [THEATRE]: () => <TheatreHead />, [SIMULATION]: () => <SimulationHead />, [VOLCAN]: () => <VolcanoHead /> };

/** Le titre de l'île : un grand chiffre ou un nom, et ce qu'on peut y faire. */
export function Head() {
  const { island, panel, guest, map, draft } = useGame();
  if (map || draft) return null;
  return <div className={`titre${panel ? " recule" : ""}`}>{guest ? <GuestHead /> : HEADS[island]?.()}</div>;
}

import { useEffect, useMemo } from "react";
import { app, useApp } from "@/data/app";
import { isAwake } from "@/domain/achievements";
import { recentNeeds, result } from "@/domain/evolution";
import { eur, percent, plural, signed } from "@/domain/format";
import { reignDays } from "@/domain/bets";
import { SUCCES, VOLCAN } from "@/engine/catalogue";
import { ARENA, game, HOME, nameOf, THEATRE, useGame } from "../game";
import { useWaiting } from "../betList";
import { nav } from "../nav";
import { BeltIcon } from "../parts/Belt";
import { useArena, useFriends } from "./friends";
import { winsToWake } from "./Medals";
import { worldName } from "../words";

const callText = (calls: number): string => (calls > 1 ? `${calls} défis t'attendent` : "Un défi t'attend");

/** Le total, et ce qu'il a fait : depuis le début, et aujourd'hui. */
function HomeHead() {
  const { facts, view, loadingRecent } = useApp();
  const { ledger } = view;
  const { arena: calls, all: waiting } = useWaiting();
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
        {calls > 0 && <button type="button" className="or choix" onClick={() => game.answerCall()}>{callText(calls)}</button>}
        {waiting > calls && <button type="button" className="sombre choix" onClick={() => game.openBook("journal", "slate")}>Une dette à confirmer</button>}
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

/** Qui porte la ceinture, et ce qu'il me reste à faire ici. */
function ArenaHead() {
  const { arena: calls } = useWaiting();
  const { me } = useApp();
  const { belt, rivals } = useArena();
  const { loaded, error } = useFriends();
  const challenge = (main: boolean) => <button type="button" className={`choix ${main ? "or" : "sombre"}`} onClick={() => game.newBet()}>Lancer un défi</button>;
  if (!rivals.length) return (
    <>
      <div className="tresor jeu">L'Arène</div>
      <p className="verdict jeu">{loaded || !me ? "Il manque juste un adversaire." : error || "Je vais chercher tes amis…"}</p>
      {loaded && <div className="boutons"><button type="button" className="or choix" onClick={() => game.set({ groups: true })}>Inviter un ami</button></div>}
    </>
  );
  const mine = belt?.holder.id === me?.id;
  const days = belt ? reignDays(belt, Date.now()) : 0;
  const choose = !!belt && mine && !belt.victim;
  return (
    <>
      <p className="surtitre">{belt ? "Champion en titre" : "Pas de champion"}</p>
      <div className="tresor jeu">{!belt ? "À prendre" : mine ? "C'est toi" : belt.holder.pseudo}</div>
      <div className="ceint"><BeltIcon /><p className="jeu">{!belt ? "Gagne, elle est à toi" : days ? `Depuis ${plural(days, "jour")}` : "Depuis aujourd'hui"}</p></div>
      <div className="boutons">
        {calls > 0 && <button type="button" className="or choix" onClick={() => game.answerCall()}>{callText(calls)}</button>}
        {!calls && choose && <button type="button" className="or choix" onClick={() => game.openStatue()}>Choisir qui porte le chapeau</button>}
        {challenge(!calls && !choose)}
        <button type="button" className="sombre choix" onClick={() => game.openBoard()}>Les paris</button>
      </div>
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

const HEADS: Record<number, () => React.ReactNode> = { [HOME]: () => <HomeHead />, [THEATRE]: () => <TheatreHead />, [ARENA]: () => <ArenaHead />, [VOLCAN]: () => <VolcanoHead /> };

/** Le titre de l'île : un grand chiffre ou un nom, et ce qu'on peut y faire. */
export function Head() {
  const { island, panel, guest, map, draft } = useGame();
  if (map || draft) return null;
  return <div className={`titre${panel ? " recule" : ""}`}>{guest ? <GuestHead /> : HEADS[island]?.()}</div>;
}

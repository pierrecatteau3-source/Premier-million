import { useEffect, useState, type CSSProperties } from "react";
import { stakeText, twice } from "@shared/bets";
import { useApp } from "@/data/app";
import { dueOf, loserOf, type Scene } from "@/domain/bets";
import { game, useGame, type Duel, type Fighter } from "../game";
import { BeltIcon } from "../parts/Belt";
import { StakeIcon } from "../parts/StakeIcon";
import "./duel.css";

/** Le titre, puis le combat. En secondes, comme dans duel.css. */
const TITLE = 1.15;
const LENGTH: Record<Scene, number> = { sent: 6.4, on: 4, won: 7 };

/** Le film d'un défi, comme l'écran « VS » d'une borne d'arcade : les deux amis face à face. */
export function DuelFilm() {
  const { duel } = useGame();
  return duel ? <Reel key={`${duel.bet.id}:${duel.scene}`} {...duel} /> : null;
}

function Reel({ bet, scene, fighters, title: belt }: Duel) {
  const me = useApp().me?.id;
  const [titled, setTitled] = useState(false);
  const on = titled && !!fighters;
  useEffect(() => {
    const id = setTimeout(() => setTitled(true), TITLE * 1000);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => game.endFight(), LENGTH[scene] * 1000);
    return () => clearTimeout(id);
  }, [on, scene]);
  const title = bet.double && scene !== "won" ? "Quitte ou double" : { sent: bet.from.id === me ? "Nouveau défi" : "Un challenger approche", on: "Défi accepté", won: "Dernier round" }[scene];
  return (
    <section className={`arcade scene-${scene}`} role="dialog" aria-modal="true" aria-label={title}>
      {on ? scene === "won" ? <Fight bet={bet} fighters={fighters} me={me} /> : <Versus bet={bet} scene={scene} fighters={fighters} me={me} /> : <p className="jeu carton-titre" role="status">{title}</p>}
      {on && belt && <p className="jeu ceinture-vs"><BeltIcon size={110} />Titre en jeu</p>}
      <div className="trame" aria-hidden="true" />
      <button type="button" className="suite-film" aria-label="Passer le combat" onClick={() => game.endFight()} />
    </section>
  );
}

/** Un combattant : deux images de garde qui alternent, puis sa pose de fin. */
function Body({ fighter: { poses }, className }: { fighter: Fighter; className: string }) {
  return (
    <span className={`lutteur ${className}`} aria-hidden="true">
      <span className="debout"><img src={poses.garde} alt="" /><img src={poses.garde2} alt="" /></span>
      {poses.end && <img className="fin" src={poses.end} alt="" />}
    </span>
  );
}

/** Un nom long s'écrit plus petit, toujours sur une ligne. */
const fit = ({ pseudo }: Fighter): CSSProperties => ({ "--n": Math.max(3, pseudo.length) }) as CSSProperties;

type Props = Pick<Duel, "bet"> & { fighters: [Fighter, Fighter]; me: string | undefined };

/** Les deux camps claquent l'un contre l'autre, le VS tombe, puis le pari et sa mise. */
function Versus({ bet, scene, fighters: [left, right], me }: Props & { scene: Scene }) {
  const cry = scene === "on" ? "C'est parti !" : bet.from.id === me ? "Défi lancé !" : "Tu relèves ?";
  return (
    <div className="versus">
      <i className="camp-a" /><i className="camp-b" /><i className="lame" />
      <Body fighter={left} className="a" /><Body fighter={right} className="b" />
      <b className="jeu plaque a" style={fit(left)}>{left.pseudo}</b><b className="jeu plaque b" style={fit(right)}>{right.pseudo}</b>
      <b className="jeu vs" aria-hidden="true">VS</b>
      <i className="eclat" />
      <div className="annonce-pari" role="status"><StakeIcon stake={bet.double ? twice(bet.stake) : bet.stake} size={76} /><p>{bet.text}</p></div>
      <p className="jeu cri">{cry}</p>
    </div>
  );
}

/** Le dernier coup : la vie du perdant se vide, K.O., et la mise change de main. */
function Fight({ bet, fighters: [left, right], me }: Props) {
  const winner = bet.winner === left.id ? left : right;
  const loser = loserOf(bet);
  const due = dueOf(bet);
  const bar = (f: Fighter, side: string) => <div className={`vie ${side}${f === winner ? "" : " vide"}`}><img src={f.face} alt="" /><b className="jeu o-coupe">{f.pseudo}</b><i><i /></i></div>;
  return (
    <div className={`ring ${winner === left ? "gagne-a" : "gagne-b"}`} style={{ "--sens": winner === left ? 1 : -1 } as CSSProperties}>
      <i className="soleil" /><i className="sol" />
      {bar(left, "a")}{bar(right, "b")}
      <Body fighter={left} className={`a ${winner === left ? "vainqueur" : "battu"}`} /><Body fighter={right} className={`b ${winner === right ? "vainqueur" : "battu"}`} />
      <svg className="choc" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0 60 30 88 12 72 40 100 50 72 60 88 88 60 70 50 100 40 70 12 88 28 60 0 50 28 40 12 12 40 30z" fill="#fff6dc" /><path d="M50 18 57 39 75 27 64 44 82 50 64 56 75 73 57 61 50 82 43 61 25 73 36 56 18 50 36 44 25 27 43 39z" fill="#ffc93c" /></svg>
      <i className="eclat" />
      <p className="jeu ko">K.O.</p>
      <p className="jeu cri">{winner.id === me ? "Tu gagnes !" : `${winner.pseudo} gagne !`}</p>
      {due && <span className="butin-vole"><StakeIcon stake={due} size={84} /></span>}
      <p className="jeu du" role="status">{!due ? (winner.id === me ? "Ta dette est effacée" : `La dette de ${winner.pseudo} est effacée`) : loser.id === me ? `Tu dois ${stakeText(due)} à ${winner.pseudo}` : `${loser.pseudo} ${winner.id === me ? "te " : ""}doit ${stakeText(due)}`}</p>
    </div>
  );
}

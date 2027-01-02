import { useEffect, type CSSProperties } from "react";
import { useApp } from "@/data/app";
import { game, useGame, type Gala as Show } from "../game";
import { BeltIcon } from "../parts/Belt";
import "./gala.css";

/** En secondes, comme dans gala.css. */
const LENGTH: Record<Show["kind"], number> = { entree: 3.7, sacre: 5 };
const CONFETTI = 46;

/** La ceinture à l'honneur : l'entrée du champion avant son combat, et le sacre quand elle change de mains. */
export function Gala() {
  const { gala } = useGame();
  return gala ? <Reel key={`${gala.kind}:${gala.who.id}`} {...gala} /> : null;
}

function Reel({ kind, who, line, body, photo, colors: [light, dark] }: Show) {
  const mine = useApp().me?.id === who.id;
  useEffect(() => {
    const id = setTimeout(() => game.endGala(), LENGTH[kind] * 1000);
    return () => clearTimeout(id);
  }, [kind]);
  const name = mine && kind === "sacre" ? "C'est toi !" : who.pseudo;
  const title = kind === "entree" ? "Champion en titre" : "Nouveau champion";
  return (
    <section className={`arcade gala ${kind}`} role="dialog" aria-modal="true" aria-label={`${title} : ${who.pseudo}`} style={{ "--c": light, "--d": dark, "--n": Math.max(4, name.length) } as CSSProperties}>
      <i className="rideau-gala" /><i className="poursuite g" /><i className="poursuite d" /><i className="rond-lumiere" />
      <p className="jeu annonceur">{title}</p>
      <span className="vedette"><img src={body} alt="" />{photo && <span className="polaroid"><i /><i /><img src={photo} alt="" /></span>}</span>
      <p className="jeu nom-gala">{name}</p>
      {kind === "sacre" && <span className="ceinture-gala"><BeltIcon size={230} /></span>}
      <p className="jeu ligne-gala">{line}</p>
      {kind === "sacre" && <div className="confettis" aria-hidden="true">{Array.from({ length: CONFETTI }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: [light, "#ffd84a", "#fff6dc", dark][i % 4], animationDelay: `${0.9 + (i % 12) * 0.12}s`, animationDuration: `${2.2 + (i % 7) * 0.25}s` }} />)}</div>}
      <div className="trame" aria-hidden="true" />
      <button type="button" className="suite-film" aria-label="Passer" onClick={() => game.endGala()} />
    </section>
  );
}

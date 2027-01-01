import { useApp } from "@/data/app";
import { ILES } from "@/engine/catalogue";
import { game, ISLANDS, nameOf, useGame } from "../game";

/** La barre des îles : son personnage, les quatre îles, et la carte. */
export function IslandBar() {
  const { island, map, faces } = useGame();
  const name = nameOf(useApp().facts.progress);
  return (
    <nav className="barre" aria-label="Îles">
      <button type="button" className="moi" aria-label={name} onClick={() => (map ? game.goTo(island, () => game.open("me")) : game.open("me"))}>{faces.me && <img src={faces.me} alt="" width={46} height={46} />}<span className="jeu">{name}</span></button>
      {ISLANDS.map((k) => <button key={k} type="button" className={`jeu${!map && k === island ? " ici" : ""}`} aria-current={!map && k === island} onClick={() => game.goTo(k)}>{ILES[k]!.nom}</button>)}
      <button type="button" className={`jeu${map ? " ici" : ""}`} aria-current={map} onClick={() => game.showMap()}>Carte</button>
    </nav>
  );
}

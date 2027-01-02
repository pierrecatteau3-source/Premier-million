import { useEffect } from "react";
import { useApp } from "@/data/app";
import { FLAGS } from "@/domain/flags";
import { eur } from "@/domain/format";
import { FAMILLES, ILES, LIEUX, OBJETS, PAR_FAMILLE, SECRETS, SUCCES, VOLCAN } from "@/engine/catalogue";
import { DRAPEAUX, MONDES } from "@/engine/mondes-liste";
import { ARENA, game, HOME, ISLANDS, nameOf, THEATRE, useGame } from "./game";
import { useArena, useFriends } from "./islands/friends";

/** Un objet de l'île : son nom, et un mot de plus. */
type Spot = [spot: string, name: string, text?: string | undefined];

const ABOUT: Record<number, string> = {
  [HOME]: "la montagne aux quinze drapeaux, la maison, le feu de camp, le journal et le panneau des quêtes",
  [THEATRE]: "ton personnage sur sa scène, entouré d'objets à lui mettre",
  [ARENA]: "le ring, la statue du champion, tes amis dans les gradins, le tableau des paris et le gong",
  [VOLCAN]: "huit galeries de médailles autour d'un volcan",
};
const TOUCH = window.matchMedia("(pointer: coarse)").matches;

/** L'île en 3D, et le nom de ses objets. Le moteur ne montre que celui de l'objet sous le curseur. */
export function Stage() {
  const s = useGame();
  const { facts, view } = useApp();
  const { progress } = facts;
  const { unlocked, flags } = progress;
  const { belt, rivals } = useArena();
  const { friends } = useFriends();
  const live = game.fights().length;
  useEffect(() => {
    game.mount();
    return () => game.unmount();
  }, []);

  const { id, niveau } = game.world();
  const shuttle = MONDES[id].navettes[niveau]![1];
  const spots = (): Spot[] => {
    if (s.map) return [];
    const me: Spot = ["pio", s.guest ? s.guest.progress.look.name : nameOf(progress)];
    const ride: Spot = ["navette", s.guest ? "Rentrer chez toi" : shuttle];
    if (s.guest) return [...FLAGS.map((_, i): Spot => [`d${i}`, i === DRAPEAUX - 1 ? "La couronne" : `Drapeau ${i + 1}`]), ride, me];
    /* Ceux qui sont assis : leur nom, et ce qu'ils portent */
    const seated = (list: typeof rivals): Spot[] => list.map((m) => [`ami-${m.id}`, m.pseudo, belt?.holder.id === m.id ? "a la ceinture" : belt?.victim === m.id ? "porte le chapeau" : undefined]);
    switch (s.island) {
      case HOME: {
        const all = FLAGS.map((f, i): Spot => [`d${i}`, eur(f), i < flags ? "planté" : i === flags ? "le prochain" : undefined]);
        /* Sans 3D, quinze étiquettes ne diraient rien de plus que la suivante */
        return [...(s.flat ? all.slice(Math.min(flags, DRAPEAUX - 1), flags + 1) : all), ["maison", "Ta maison"], ...(s.flat ? [] : seated(friends)), ["camp", "Tes amis"], ["journal", "Ton journal"], ["quetes", "Tes quêtes"], ride, me];
      }
      case THEATRE: return [...game.shelf().map((n, i): Spot => [String(i), n >= 0 ? OBJETS[n]!.court : LIEUX[i]!.nom, n >= 0 && !(OBJETS[n]!.id in unlocked) ? "à essayer" : undefined]), ["rideau", "Tous tes objets"], ride, me];
      case ARENA: {
        const ring = game.onRing();
        return [...seated(friends), ["ring", ring ? "Le combat" : "Le ring", ring ? undefined : "à vous deux"], ["statue", belt ? belt.holder.pseudo : "La ceinture", belt ? "a la ceinture" : "à prendre"], ["tableau", "Les paris", live ? `${live} en cours` : undefined], ["gong", "Lancer un défi"], ride, me];
      }
      default: return [
        ...FAMILLES.map((f, i): Spot => [String(i), f.nom, `${PAR_FAMILLE[i]!.filter((q) => q.id in unlocked).length} sur ${PAR_FAMILLE[i]!.length}`]),
        ...(s.flat ? [] : SUCCES.map((q): Spot => [`s${q.n}`, q.f === SECRETS && !(q.id in unlocked) ? "Un secret" : q.nom, q.id in unlocked ? "gagné" : undefined])),
        [String(FAMILLES.length), "Le volcan"], ride, me,
      ];
    }
  };

  const won = SUCCES.filter((q) => q.id in unlocked).length;
  const signs: Record<number, string> = { [HOME]: eur(view.context.wealth), [THEATRE]: nameOf(progress), [ARENA]: belt ? belt.holder.pseudo : rivals.length ? "Ceinture à prendre" : "Entre amis", [VOLCAN]: `${won} sur ${SUCCES.length}` };
  return (
    <div className={`vue${s.flat ? " plat" : ""}`} ref={game.view as React.RefObject<HTMLDivElement>} onPointerDown={(e) => { if (e.button === 2 || TOUCH) game.walked(); }}>
      <canvas ref={game.canvas} role="img" aria-label={s.map ? "Tes quatre îles, vues de loin" : `Île en 3D : ${ABOUT[s.island]}`} />
      <div ref={game.markers as React.RefObject<HTMLDivElement>}>
        {spots().map(([spot, name, text]) => <button key={spot} type="button" data-c={spot} className="etiq" onClick={() => game.touch(spot)}><span className="jeu">{name}</span>{text && <span className="num">{text}</span>}</button>)}
      </div>
      <div ref={game.pennants as React.RefObject<HTMLDivElement>}>
        {ISLANDS.map((k) => <button key={k} type="button" className={`fanion${s.island === k ? " choisi" : ""}`} data-k={k} onClick={() => game.goTo(k)}><span className="jeu">{ILES[k]!.nom}</span><span className="num">{signs[k]}</span></button>)}
      </div>
    </div>
  );
}

/** Comment marcher, dit une seule fois. */
export const WalkHint = () => <p className="astuce">{TOUCH ? "Touche le sol pour marcher." : "Clic droit pour marcher, clic gauche pour toucher."}</p>;

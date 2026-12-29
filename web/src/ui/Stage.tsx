import { useEffect } from "react";
import { useApp } from "@/data/app";
import { climb, monthsUntil } from "@/domain/analysis";
import { eur, percent, plural } from "@/domain/format";
import { AMARRES, ANALYSE, CORPS, FAMILLES, ILES, OBJETS, PAR_FAMILLE, PILIERS, SUCCES, VOLCAN } from "@/engine";
import { game, HOME, SETTINGS, THEATRE, useGame, WEALTH } from "./game";
import { PillarIcon } from "./parts/PillarIcon";
import { thingState } from "./things";
import { goalName, whenReached } from "./words";

type Marker = { name: string; text: string; on: boolean; className?: string; hidden?: boolean };

export const IMAGES = [
  { name: "Nette", text: "Le rendu le plus détaillé. C'est le réglage de départ." },
  { name: "Fluide", text: "Un peu moins fin, avec des mouvements plus souples." },
  { name: "Légère", text: "Pour un petit appareil ou une batterie faible." },
] as const;

/** L'île en 3D, et les étiquettes que le moteur promène dessus. */
export function Stage() {
  const s = useGame();
  const { facts, view } = useApp();
  const { value, holdings, invested, gain } = view.context;
  const { profile, progress, decisions } = facts;
  const today = view.ledger.today;
  useEffect(() => {
    game.mount();
    return () => game.unmount();
  }, []);

  const sim = game.simulate();
  const found = "boussole" in progress.marks;
  const won = SUCCES.filter((q) => q.id in progress.unlocked).length;
  const nests = game.nests();

  const markers = (): Marker[] => {
    if (s.map || s.island === ANALYSE) return [];
    if (s.island === HOME) {
      const way = climb(value, profile.goal);
      const next = way.next ?? profile.goal;
      const when = (target: number): string => (value >= target ? "Atteint" : whenReached(monthsUntil(target, value, profile.monthlySaving), profile.birthYear, today));
      return [
        { name: goalName(next), text: when(next), on: s.flag === 0, hidden: next === profile.goal },
        { name: goalName(profile.goal), text: when(profile.goal), on: s.flag === 1 },
        ...(way.previous && way.previous !== profile.goal ? [{ name: goalName(way.previous), text: "Atteint", on: s.flag === 2 }] : []),
      ];
    }
    if (s.island === WEALTH) return holdings.slice(0, AMARRES.length).map((h, i) => ({ name: h.asset.name, text: eur(h.value), on: s.asset === i }));
    if (s.island === THEATRE) return game.shelf(s).map((n) => ({ ...thingState(n, facts, s.trying), on: s.thing === n })).map((o) => ({ name: o.short, text: o.state, on: o.on }));
    if (s.island === SETTINGS)
      return [
        ["Épargne", `${eur(profile.monthlySaving)} par mois`],
        ["Objectif", goalName(profile.goal)],
        ["Image", IMAGES[progress.image].name],
        ["Journal", plural(decisions.length, "décision")],
      ].map(([name, text], i) => ({ name: name!, text: text!, on: s.setting === i }));
    return FAMILLES.map((f, i) => {
      const list = PAR_FAMILLE[i]!;
      const done = list.filter((q) => q.id in progress.unlocked).length;
      const on = s.family === i;
      return { name: f.nom, text: on ? (nests[i] === 1 ? "Touche l'œuf" : `${done} sur ${list.length}`) : `${done}/${list.length}`, on, className: `mini${!on && nests[i] === 1 ? " pret" : ""}` };
    });
  };

  const things = OBJETS.filter((o) => o.id in progress.unlocked).length;
  const pennants = [
    eur(value),
    holdings.length ? `${plural(holdings.length, "placement")}, ${percent(invested > 0 ? gain / invested : 0)}` : "Aucun placement",
    `Risque ${view.context.riskScore} sur 100`,
    `${things} objets sur ${OBJETS.length}`,
    `${eur(profile.monthlySaving)} par mois`,
    found ? `${won} succès sur ${SUCCES.length}` : "Ça fume, là-bas",
  ];
  const describe = [
    "Île en 3D : la montagne du million, avec un drapeau par étape et une couronne au sommet",
    `Île en 3D : ${holdings.length ? `une montgolfière par placement, ${Math.min(holdings.length, AMARRES.length)} en tout` : "un pré encore vide, prêt à recevoir des montgolfières"}`,
    "Île en 3D avec quatre quartiers : la ville des actions, la mine crypto, le village immobilier et la chambre forte",
    `Île en 3D : Pio sur sa scène, entouré de cinq ${s.place >= CORPS ? "décors" : "objets"}`,
    "Île en 3D : un atelier avec un moulin, un télescope, une machine à engrenages et un grand livre ouvert",
    "Île en 3D : un volcan qui crache, des ptérodactyles et huit nids, un par catégorie de succès",
  ][s.island];

  return (
    <div className="vue" ref={game.view as React.RefObject<HTMLDivElement>}>
      <canvas ref={game.canvas} role="img" aria-label={s.map ? "Cinq îles volantes, une par écran, et de la fumée au loin" : describe} />
      <button type="button" className="nuee" ref={game.cloud} onClick={() => game.toggleStorm()} aria-pressed={s.storm} aria-label="Nuage noir : déclencher ou calmer la tempête" hidden={s.flat}>
        <span className="jeu sombre" aria-hidden="true">{s.storm ? "Calmer le ciel" : "Tempête"}</span>
      </button>
      {PILIERS.map((p, i) => (
        <button key={p.nom} type="button" className={`etiq${s.pillar === i ? " choisi" : ""}`} ref={game.labels[i] as React.RefObject<HTMLButtonElement>} onClick={() => game.choosePillar(i)} aria-pressed={s.pillar === i}>
          <PillarIcon pillar={i} />
          <span className="etiq-texte"><span className="jeu">{p.nom}</span><span className="num">{Math.round(sim.share[i]! * 100)} %</span></span>
        </button>
      ))}
      <div ref={game.markers as React.RefObject<HTMLDivElement>}>
        {markers().map((m, i) => (
          <button key={i} type="button" className={`etiq repere3 ${m.className ?? ""}${m.on ? " choisi" : ""}`} onClick={() => game.touch(i)} aria-pressed={m.on} hidden={m.hidden}>
            <span className="etiq-texte"><span className="jeu">{m.name}</span><span className="num">{m.text}</span></span>
          </button>
        ))}
      </div>
      <div ref={game.pennants as React.RefObject<HTMLDivElement>}>
        {ILES.map((o, i) => (
          <button key={o.nom} type="button" className={`fanion${s.island === i ? " choisi" : ""}`} data-k={i} onClick={(e) => game.goTo(i, e)}>
            <span className="jeu">{i === VOLCAN && !found ? "???" : o.nom}</span>
            <span className="num">{pennants[i]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

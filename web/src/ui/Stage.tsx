import { useEffect } from "react";
import { useApp } from "@/data/app";
import { climb } from "@/domain/analysis";
import { eur, percent, plural } from "@/domain/format";
import { isOpen, unlockHint } from "@/domain/unlocks";
import { AMARRES, ANALYSE, FAMILLES, ILES, OBJETS, PAR_FAMILLE, PILIERS, SUCCES, VOLCAN } from "@/engine";
import { game, HOME, SETTINGS, THEATRE, useGame, WEALTH } from "./game";
import { placeName } from "./things";
import { arrival, goalName, nick } from "./words";

type Marker = { spot: string; name: string; text: string; ready?: boolean };

export const IMAGES = [
  { name: "Nette", text: "Le rendu le plus détaillé. C'est le réglage de départ." },
  { name: "Fluide", text: "Un peu moins fin, avec des mouvements plus souples." },
  { name: "Légère", text: "Pour un petit appareil ou une batterie faible." },
] as const;

/** L'île en 3D, et le nom de ses objets. Le moteur ne montre que celui de l'objet sous le curseur. */
export function Stage() {
  const s = useGame();
  const { facts, view } = useApp();
  const { wealth, holdings, invested, gain } = view.context;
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

  /* Le nom des objets de l'île. Les quatre quartiers de l'île Analyse ont leurs propres étiquettes */
  const markers = (): Marker[] => {
    if (s.map) return [];
    const thing = (spot: string, name: string, text = ""): Marker => ({ spot, name, text });
    const pio = thing("pio", "Pio");
    if (s.island === HOME) {
      const way = climb(wealth, profile.goal);
      const next = way.next ?? profile.goal;
      const when = (target: number): string => arrival(target, wealth, profile, today);
      return [
        ...(next === profile.goal ? [] : [{ spot: "0", name: goalName(next), text: when(next) }]),
        { spot: "1", name: goalName(profile.goal), text: when(profile.goal) },
        ...(way.previous && way.previous !== profile.goal ? [{ spot: "2", name: goalName(way.previous), text: "Atteint" }] : []),
        thing("maison", "Ta maison"),
        thing("camp", "Tes amis"),
        pio,
      ];
    }
    if (s.island === WEALTH) return [...holdings.slice(0, AMARRES.length).map((h, i) => ({ spot: String(i), name: nick(h.asset.name), text: `${eur(h.value)}, ${percent(h.gainRatio)}` })), ...(facts.movements.length ? [thing("coffre", "Le coffre")] : []), thing("tableau", "Tout ton portefeuille"), thing("gonfler", "Ajouter"), pio];
    if (s.island === ANALYSE) return [thing("pancarte", "La grande analyse"), thing("machine", "Voyager dans le temps"), pio];
    if (s.island === THEATRE) return [...game.shelf(s.trying).map((n, i) => ({ spot: String(i), name: placeName(i, found), text: n >= 0 ? OBJETS[n]!.court : "Vide" })), thing("rideau", "Tous tes objets"), pio];
    if (s.island === SETTINGS)
      return [
        { spot: "0", name: "Épargne", text: `${eur(profile.monthlySaving)} par mois` },
        { spot: "1", name: "Objectif", text: goalName(profile.goal) },
        { spot: "2", name: "Image", text: IMAGES[progress.image].name },
        { spot: "3", name: "Journal", text: plural(decisions.length, "décision") },
        thing("coffre", "Tes données"),
        pio,
      ];
    const nestTags = FAMILLES.map((f, i) => {
      const list = PAR_FAMILLE[i]!;
      const done = list.filter((q) => q.id in progress.unlocked).length;
      const ready = nests[i] === 1;
      return { spot: String(i), name: f.nom, text: ready ? "Touche l'œuf" : `${done} sur ${list.length}`, ready };
    });
    return [...nestTags, pio];
  };

  const things = OBJETS.filter((o) => o.id in progress.unlocked).length;
  const pennants = [
    eur(wealth),
    holdings.length ? `${plural(holdings.length, "placement")}, ${percent(invested > 0 ? gain / invested : 0)}` : "Aucun placement",
    `Risque ${view.context.riskScore} sur 100`,
    `${things} objets sur ${OBJETS.length}`,
    `${eur(profile.monthlySaving)} par mois`,
    found ? `${won} succès sur ${SUCCES.length}` : "Ça fume, là-bas",
  ].map((text, i) => (isOpen(progress.marks, i) ? text : unlockHint(view.context, i)));
  const smoke = isOpen(progress.marks, VOLCAN);
  const describe = [
    "Île en 3D : la montagne du million, avec un drapeau par étape et une couronne au sommet",
    `Île en 3D : ${holdings.length ? `une montgolfière par placement, ${Math.min(holdings.length, AMARRES.length)} en tout` : "un pré encore vide, prêt à recevoir des montgolfières"}`,
    "Île en 3D avec quatre quartiers : la ville des actions, la mine crypto, le village immobilier et la chambre forte",
    "Île en 3D : Pio sur sa scène, entouré d'un socle par emplacement, avec ce qu'il porte",
    "Île en 3D : un atelier avec un moulin, un télescope, une machine à engrenages et un grand livre ouvert",
    "Île en 3D : un volcan qui crache, des ptérodactyles et huit nids, un par catégorie de succès",
  ][s.island];

  return (
    <div className={`vue${s.flat ? " plat" : ""}`} ref={game.view as React.RefObject<HTMLDivElement>}>
      <canvas ref={game.canvas} role="img" aria-label={s.map ? `Cinq îles volantes${smoke ? ", et de la fumée au loin" : ", dont certaines encore dans la brume"}` : describe} />
      <button type="button" className="nuee" ref={game.cloud} onClick={() => game.toggleStorm()} aria-pressed={s.storm} aria-label="Nuage noir : déclencher ou calmer la tempête" hidden={s.flat}>
        <span className="jeu sombre" aria-hidden="true">{s.storm ? "Calmer le ciel" : "Tempête"}</span>
      </button>
      {PILIERS.map((p, i) => (
        <button key={p.nom} type="button" data-c={i} className={`etiq${s.spot === String(i) ? " choisi" : ""}`} ref={game.labels[i] as React.RefObject<HTMLButtonElement>} onClick={() => game.touch(String(i))} aria-pressed={s.spot === String(i)}>
          <span className="jeu">{p.nom}</span>
          <span className="num">{sim.after[i]! > 0 ? `${Math.round(sim.share[i]! * 100)} %` : "Rien encore"}</span>
        </button>
      ))}
      <div ref={game.markers as React.RefObject<HTMLDivElement>}>
        {markers().map((m) => (
          <button key={m.spot} type="button" data-c={m.spot} className={`etiq${m.ready ? " pret" : ""}${s.spot === m.spot ? " choisi" : ""}`} onClick={() => game.touch(m.spot)} aria-pressed={s.spot === m.spot}>
            <span className="jeu">{m.name}</span>
            {m.text && <span className="num">{m.text}</span>}
          </button>
        ))}
      </div>
      <div ref={game.pennants as React.RefObject<HTMLDivElement>}>
        {ILES.map((o, i) => ({ o, i, open: isOpen(progress.marks, i) })).filter((x) => x.i !== VOLCAN || x.open).map(({ o, i, open }) => (
          <button key={o.nom} type="button" className={`fanion${s.island === i ? " choisi" : ""}${open ? "" : " brume"}`} data-k={i} onClick={(e) => game.goTo(i, e)}>
            <span className="jeu">{i === VOLCAN && !found ? "???" : o.nom}</span>
            <span className="num">{pennants[i]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

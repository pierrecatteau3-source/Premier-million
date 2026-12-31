import type { ReactNode } from "react";
import { ANALYSE, FAMILLES, VOLCAN } from "@/engine/catalogue";
import { game, HOME, SETTINGS, THEATRE, useGame, WEALTH } from "./game";
import { PillarCard, StormCard, TimeTravel } from "./islands/AnalysisIsland";
import { FlagCard, HouseCard } from "./islands/HomeIsland";
import { EngineCard, TelescopeCard, WindmillCard } from "./islands/SettingsIsland";
import { SlotPanel } from "./islands/TheatreIsland";
import { NestPanel } from "./islands/VolcanoIsland";
import { BalloonCard } from "./islands/WealthIsland";
import { PioPanel } from "./Pio";
import { room } from "./room";

/** La fiche d'un objet. Rien pour ceux qui ouvrent un grand panneau. */
function cardOf(island: number, spot: string): ReactNode {
  if (spot === "pio") return <PioPanel />;
  const numbered = /^\d+$/.test(spot);
  switch (island) {
    case HOME: return numbered ? <FlagCard /> : spot === "maison" ? <HouseCard /> : null;
    case WEALTH: return numbered ? <BalloonCard /> : null;
    case ANALYSE: return numbered ? <PillarCard /> : spot === "nuage" ? <StormCard /> : null;
    case THEATRE: return numbered ? <SlotPanel /> : null;
    case SETTINGS: return [<WindmillCard key="0" />, <TelescopeCard key="1" />, <EngineCard key="2" />][numbered ? Number(spot) : -1] ?? null;
    case VOLCAN: return numbered && Number(spot) < FAMILLES.length ? <NestPanel /> : null;
    default: return null;
  }
}

/** La fiche de l'objet touché, à droite de l'île, ou en bas sur un téléphone. */
export function Panel() {
  const { spot, island, map, traveling } = useGame();
  if (!spot || map || traveling) return null;
  if (island === ANALYSE && spot === "machine") return <TimeTravel />;
  const card = cardOf(island, spot);
  if (!card) return null;
  return (
    <aside className="cote" key={`${island}:${spot}`} ref={room} aria-label="Fiche">
      <button type="button" className="croix" aria-label="Fermer" onClick={() => game.closeSpot()}>×</button>
      {card}
    </aside>
  );
}

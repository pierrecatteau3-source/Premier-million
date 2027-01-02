import type { ReactNode } from "react";
import { useGame, type Panel, type PanelId } from "../game";
import { room } from "../room";
import { Camp } from "./Camp";
import { ChapterCard } from "./Chapters";
import { Editor } from "./Editor";
import { FlagCard, WorldCard } from "./FlagCard";
import { StormCard, TimeCard, WhatIf } from "./Future";
import { House } from "./House";
import { FamilyCard, MedalCard, VolcanoCard } from "./Medals";
import { MeCard } from "./MeCard";
import { QuestsCard } from "./QuestsCard";
import { Wardrobe } from "./Wardrobe";

const CARDS: Record<PanelId, (panel: Panel) => ReactNode> = {
  face: () => <Editor />,
  me: () => <MeCard />,
  wardrobe: () => <Wardrobe />,
  flag: ({ n }) => <FlagCard n={n} />,
  world: () => <WorldCard />,
  chapter: ({ n }) => <ChapterCard n={n} />,
  house: () => <House />,
  quests: () => <QuestsCard />,
  camp: () => <Camp />,
  time: () => <TimeCard />,
  whatIf: () => <WhatIf />,
  storm: () => <StormCard />,
  medal: ({ n }) => <MedalCard n={n} />,
  family: ({ n }) => <FamilyCard n={n} />,
  volcano: () => <VolcanoCard />,
};

/** La fiche de l'objet touché : à droite de l'île, ou en bas sur un téléphone. */
export function Panels() {
  const { panel } = useGame();
  if (!panel) return null;
  return <aside className={`cote${panel.id === "face" ? " seule" : ""}`} key={`${panel.id}:${panel.n}`} ref={room} aria-label="Fiche">{CARDS[panel.id](panel)}</aside>;
}

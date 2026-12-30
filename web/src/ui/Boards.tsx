import type { ReactNode } from "react";
import { game, useGame, type Board } from "./game";
import { Groups } from "./Groups";
import { AnalysisDetails } from "./islands/AnalysisIsland";
import { SettingsDetails } from "./islands/SettingsIsland";
import { TheatreDetails } from "./islands/TheatreIsland";
import { VolcanoDetails } from "./islands/VolcanoIsland";
import { PortfolioDetails, WealthDetails } from "./islands/WealthIsland";
import { Dialog } from "./parts/Dialog";

const BOARDS: Record<Board, { title: string; content: () => ReactNode }> = {
  friends: { title: "Autour du feu", content: () => <Groups /> },
  history: { title: "Ton historique", content: () => <WealthDetails /> },
  portfolio: { title: "Ton portefeuille", content: () => <PortfolioDetails /> },
  analysis: { title: "La grande analyse", content: () => <AnalysisDetails /> },
  collection: { title: "Mes objets", content: () => <TheatreDetails /> },
  data: { title: "Le coffre", content: () => <SettingsDetails /> },
  trophies: { title: "Le mur des trophées", content: () => <VolcanoDetails /> },
};

/** Le grand panneau qu'un objet de l'île vient d'ouvrir. */
export function Boards() {
  const { board } = useGame();
  if (!board) return null;
  const { title, content } = BOARDS[board];
  return <Dialog key={board} wide title={title} onClose={() => game.closeBoard()}>{content()}</Dialog>;
}

import type { ReactNode } from "react";
import { useApp } from "@/data/app";
import { eur } from "@/domain/format";
import { game, useGame, type Board } from "./game";
import { Groups } from "./Groups";
import { AnalysisDetails, RiskCard } from "./islands/AnalysisIsland";
import { SettingsDetails } from "./islands/SettingsIsland";
import { TheatreDetails } from "./islands/TheatreIsland";
import { VolcanoDetails } from "./islands/VolcanoIsland";
import { WealthDetails } from "./islands/WealthIsland";
import { Dialog } from "./parts/Dialog";

const PROJECTIONS = "Les projections supposent 5 % d'épargne en plus chaque année et 8 % de rendement par an, sans garantie.";

/** D'où sortent les chiffres, et ce qu'ils ne sont pas. */
function Note({ storm = false }: { storm?: boolean }) {
  const { emergencyFund } = useApp().facts.profile;
  return <p style={{ fontSize: 14, color: "#b9a27f", maxWidth: "90ch" }}>{storm ? "La tempête est un scénario fictif : actions −30 %, crypto −60 %, immobilier −5 %. " : ""}{PROJECTIONS}{emergencyFund > 0 ? ` Tes ${eur(emergencyFund)} de côté sont comptés à part.` : ""} Ce ne sont pas des conseils d'investissement.</p>;
}

const BOARDS: Record<Board, { title: string; content: () => ReactNode }> = {
  friends: { title: "Autour du feu", content: () => <Groups /> },
  history: { title: "Ton historique", content: () => <WealthDetails /> },
  analysis: { title: "La grande analyse", content: () => <><RiskCard /><AnalysisDetails /><Note storm /></> },
  collection: { title: "La collection", content: () => <TheatreDetails /> },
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

import type { ReactNode } from "react";
import { useGame, type Panel, type PanelId } from "../game";
import { room } from "../room";
import { Board, FriendCard, StatueCard } from "./Arena";
import { BetCard } from "./Bets";
import { Camp } from "./Camp";
import { Again, BetForm } from "./Challenge";
import { ChapterCard } from "./Chapters";
import { Editor } from "./Editor";
import { FlagCard, WorldCard } from "./FlagCard";
import { House } from "./House";
import { FamilyCard, MedalCard, VolcanoCard } from "./Medals";
import { MeCard } from "./MeCard";
import { PollCard } from "./Polls";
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
  bet: ({ bet, n }) => <BetCard id={bet!} back={n === 1} />,
  newBet: (panel) => <BetForm {...panel} />,
  again: ({ bet }) => <Again id={bet!} />,
  poll: ({ bet, n }) => <PollCard id={bet!} back={n === 1} />,
  board: () => <Board />,
  statue: () => <StatueCard />,
  friend: ({ who }) => <FriendCard id={who!} />,
  medal: ({ n }) => <MedalCard n={n} />,
  family: ({ n }) => <FamilyCard n={n} />,
  volcano: () => <VolcanoCard />,
};

/** Ces fiches ont beaucoup à montrer : sur un téléphone, elles montent plus haut. */
const TALL: PanelId[] = ["bet", "newBet", "again", "poll", "statue"];

/** La fiche de l'objet touché : à droite de l'île, ou en bas sur un téléphone. */
export function Panels() {
  const { panel } = useGame();
  if (!panel) return null;
  return <aside className={`cote${panel.id === "face" ? " seule" : TALL.includes(panel.id) ? " haute" : ""}`} key={`${panel.id}:${panel.n}:${panel.bet ?? ""}:${panel.who ?? ""}`} ref={room} aria-label="Fiche">{CARDS[panel.id](panel)}</aside>;
}

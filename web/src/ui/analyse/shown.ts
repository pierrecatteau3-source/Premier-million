import { useMemo } from "react";
import { useApp } from "@/data/app";
import { PILLARS, type Asset } from "@/domain/types";
import type { Ledger } from "@/domain/valuation";
import { useNav } from "../nav";
import { nick, pillarName } from "../words";

export interface Shown {
  /** Les comptes de ce qui est affiché : tout, une catégorie ou un placement */
  ledger: Ledger;
  /** Vide quand rien n'est filtré */
  name: string;
  asset: Asset | undefined;
  /** -1 sans catégorie choisie */
  pillar: number;
}

/** Ce que l'écran Analyse montre en ce moment. Ses fenêtres de détail parlent de la même chose. */
export function useShown(): Shown {
  const { facts, view } = useApp();
  const { filter } = useNav();
  const asset = filter?.type === "asset" ? facts.assets.find((a) => a.id === filter.id) : undefined;
  const pillar = filter?.type === "pillar" ? filter.pillar : -1;
  const ledger = useMemo(() => (asset ? view.ledger.only((a) => a.id === asset.id) : pillar >= 0 ? view.ledger.only((a) => a.pillar === PILLARS[pillar]) : view.ledger), [view.ledger, asset, pillar]);
  return { ledger, name: asset ? nick(asset.name) : pillar >= 0 ? pillarName(pillar) : "", asset, pillar };
}

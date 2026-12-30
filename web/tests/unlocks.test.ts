import { describe, expect, it } from "vitest";
import type { Context } from "@/domain/achievements";
import { emptyProgress } from "@/domain/types";
import { isEarned, isOpen, nextIsland, openKey, unlockHint } from "@/domain/unlocks";
import { buy, context, manual } from "./helpers";

const WEALTH = 1, ANALYSIS = 2, THEATRE = 3, SETTINGS = 4, VOLCANO = 5;
const wins = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`s${i}`, "2026-12-29"]));
/** Des placements à ces valeurs, des succès gagnés, des îles déjà ouvertes. */
const player = (values: number[], won = 0, open: number[] = []): Context => {
  const assets = values.map(() => manual());
  return context({ assets, movements: assets.map((a, i) => buy(a, "2026-12-01", values[i]!)), progress: { ...emptyProgress(), unlocked: wins(won), marks: Object.fromEntries(open.map((i) => [openKey(i), "2026-12-29"])) } });
};
const marksOf = (c: Context) => c.facts.progress.marks;
const plain = (s: string) => s.replace(/[\u202f\u00a0]/g, " ");

describe("Les îles qui sortent de la brume", () => {
  it("laisse Accueil et Réglages ouverts dès le départ, et cache tout le reste", () => {
    expect([0, WEALTH, ANALYSIS, THEATRE, SETTINGS, VOLCANO].filter((i) => isOpen({}, i))).toEqual([0, SETTINGS]);
  });

  it("n'ouvre rien sans mouvement, même avec des succès", () => {
    expect(nextIsland(player([], 20))).toBeNull();
    expect(nextIsland(context({ assets: [manual()] }))).toBeNull();
  });

  it("ouvre Patrimoine au premier placement", () => {
    expect(nextIsland(player([10]))).toBe(WEALTH);
  });

  it("ouvre Analyse à 3 placements ou à 3 000 €", () => {
    expect(isEarned(player([1, 1]), ANALYSIS)).toBe(false);
    expect(isEarned(player([1, 1, 1]), ANALYSIS)).toBe(true);
    expect(isEarned(player([2_999]), ANALYSIS)).toBe(false);
    expect(isEarned(player([3_000]), ANALYSIS)).toBe(true);
  });

  it("ouvre le théâtre à 8 succès et le volcan à 15", () => {
    expect([7, 8].map((n) => isEarned(player([1], n), THEATRE))).toEqual([false, true]);
    expect([14, 15].map((n) => isEarned(player([1], n), VOLCANO))).toEqual([false, true]);
  });

  it("présente une seule île à la fois, dans l'ordre", () => {
    const open: number[] = [];
    const order: number[] = [];
    for (let next = nextIsland(player([5_000], 15, open)); next !== null; next = nextIsland(player([5_000], 15, open))) {
      order.push(next);
      open.push(next);
    }
    expect(order).toEqual([WEALTH, ANALYSIS, THEATRE, VOLCANO]);
  });

  it("n'attend pas une île pas encore gagnée pour en présenter une autre", () => {
    expect(nextIsland(player([100], 8, [WEALTH]))).toBe(THEATRE);
  });

  it("garde une île ouverte même si la somme redescend", () => {
    const c = player([500], 0, [WEALTH, ANALYSIS]);
    expect(isEarned(c, ANALYSIS)).toBe(false);
    expect(isOpen(marksOf(c), ANALYSIS)).toBe(true);
    expect(nextIsland(c)).toBeNull();
  });

  it("garde le volcan de ceux qui l'avaient déjà trouvé", () => {
    expect(isOpen({ boussole: "2026-12-01" }, VOLCANO)).toBe(true);
    expect(isOpen({ boussole: "2026-12-01" }, THEATRE)).toBe(false);
  });

  it("dit ce qu'il reste à faire, sauf pour le volcan", () => {
    expect(plain(unlockHint(player([]), WEALTH))).toBe("Ajoute un premier placement");
    expect(plain(unlockHint(player([]), ANALYSIS))).toBe("Encore 3 placements, ou 3 000 €");
    const c = player([1_200], 5);
    expect(unlockHint(c, WEALTH)).toBe("Elle arrive");
    expect(plain(unlockHint(c, ANALYSIS))).toBe("Encore 2 placements, ou 1 800 €");
    expect(plain(unlockHint(c, THEATRE))).toBe("Encore 3 succès");
    expect(unlockHint(c, VOLCANO)).toBe("");
  });
});

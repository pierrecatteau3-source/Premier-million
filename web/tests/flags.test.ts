import { describe, expect, it } from "vitest";
import { FLAGS, flagMonths, keepFlags, planted, toNext } from "@/domain/flags";
import { DRAPEAUX, mondeDe } from "@/engine/mondes-liste.js";
import { worldName } from "@/ui/words";
import { buy, estimate, ledger, manual } from "./helpers";

const none = { flags: 0, aside: 0 };
const home = manual();
/** Un bien acheté, puis estimé à ces valeurs, le 1er de chaque mois de 2026. */
const worth = (...values: number[]) => ledger({ assets: [home], movements: [buy(home, "2026-01-01", values[0]!)], estimates: values.map((v, i) => estimate(home, `2026-${String(i + 1).padStart(2, "0")}-01`, v)) });

describe("Les drapeaux", () => {
  it("sont quinze, comme sur la montagne, du plus petit au plus grand", () => {
    expect(FLAGS).toHaveLength(DRAPEAUX);
    expect([...FLAGS].sort((a, b) => a - b)).toEqual(FLAGS);
  });
  it("se plantent dès la somme atteinte", () => expect([0, 999, 1_000, 2_499, 1e6, 5e6].map(planted)).toEqual([0, 0, 1, 1, 15, 15]));
  it("changent de monde à chaque fois, puis recommencent un niveau plus haut", () => {
    expect([0, 1, 4, 5, 9, 14].map(mondeDe)).toEqual([
      { id: "ciel", niveau: 0 }, { id: "mer", niveau: 0 }, { id: "lave", niveau: 0 }, { id: "ciel", niveau: 1 }, { id: "lave", niveau: 1 }, { id: "lave", niveau: 2 },
    ]);
    expect([15, 16].map(mondeDe)).toEqual([{ id: "or", niveau: 0 }, { id: "or", niveau: 0 }]);
  });
  it("disent le monde et son niveau", () => expect([0, 6, 15].map(worldName)).toEqual(["Prairie, niveau 1", "Mer, niveau 2", "Le million"]));
  it("disent où on en est avant le suivant, sans passer sous zéro après une baisse", () => {
    expect(toNext(500, 0)).toBe(0.5);
    expect(toNext(1_750, 1)).toBe(0.5);
    expect(toNext(700, 1)).toBe(0);
    expect(toNext(2e6, 15)).toBe(1);
  });
  it("restent plantés quand le marché baisse", () => {
    const fallen = worth(12_000, 9_000);
    expect(keepFlags({ flags: 4, aside: 0 }, fallen, 9_000, 0).flags).toBe(4);
  });
  it("restent plantés quand l'argent de côté est dépensé", () => {
    const before = keepFlags(none, worth(8_000), 12_000, 4_000);
    expect(before).toEqual({ flags: 4, aside: 4_000 });
    expect(keepFlags(before, worth(8_000), 8_000, 0)).toBe(before);
  });
  it("partent si l'historique est corrigé", () => {
    const typo = keepFlags(none, worth(250_000), 250_000, 0);
    expect(typo.flags).toBe(11);
    expect(keepFlags(typo, worth(25_000), 25_000, 0).flags).toBe(5);
  });
  it("attendent le portefeuille sur un nouvel appareil", () => expect(keepFlags({ flags: 6, aside: 0 }, ledger({}), 0, 0).flags).toBe(6));
  it("connaissent leur mois, sauf ceux jamais atteints", () => expect(flagMonths(worth(900, 2_600, 1_200)).slice(0, 4)).toEqual(["2026-01", "2026-01", null, null]));
});

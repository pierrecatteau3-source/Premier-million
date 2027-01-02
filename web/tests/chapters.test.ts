import { describe, expect, it } from "vitest";
import { asideGoal, budgetOf, chapterOf, CHAPTERS, dropOf, stepOf, yearOf } from "@/domain/chapters";
import { emptyProgress } from "@/domain/types";
import { PAR_ID } from "@/engine/catalogue";
import { profile } from "./helpers";

describe("Les chapitres", () => {
  it("changent tous les cinq drapeaux, et finissent au million", () => {
    expect([0, 4, 5, 9, 10, 14, 15].map(stepOf)).toEqual([1, 1, 2, 2, 3, 3, 4]);
    expect(chapterOf(15).n).toBe(3);
  });
  it("se suivent sans trou", () => expect(CHAPTERS.map(budgetOf)).toEqual([[0, 20_000], [20_000, 150_000], [150_000, 1_000_000]]));
  it("proposent une répartition complète, et de moins en moins de risque", () => {
    for (const { mix } of CHAPTERS) expect(mix.reduce((a, b) => a + b)).toBe(100);
    expect(CHAPTERS.map((c) => c.alone)).toEqual([30, 20, 10]);
  });
  it("mettent en avant des succès qui existent", () => {
    for (const id of CHAPTERS.flatMap((c) => [...c.wins, c.last])) expect(PAR_ID[id], id).toBeTypeOf("number");
  });
  it("comptent une baisse en mois d'épargne", () => {
    expect(dropOf(24_000, 600)).toEqual({ loss: 2_400, months: 4 });
    expect(dropOf(24_000, 0).months).toBeNull();
  });
  it("comparent un an de versements à ce qu'il rapporte", () => {
    const [paid, gained] = yearOf(200);
    expect(paid).toBe(2_400);
    expect(gained).toBeCloseTo(200 * (1.05 ** (1 / 12) * 0.05 / (1.05 ** (1 / 12) - 1) - 12), 6);
    expect(yearOf(0)).toEqual([0, 0]);
  });
  it("demandent un mois de côté, puis trois, puis six", () => {
    const goal = (flags: number, emergencyFund: number, monthlyExpenses = 1_000) => asideGoal({ profile: profile({ emergencyFund, monthlyExpenses }), progress: { ...emptyProgress(), flags } });
    expect([goal(0, 0), goal(0, 1_000), goal(0, 3_000), goal(7, 3_000), goal(12, 3_000), goal(12, 6_000)]).toEqual([1, 3, 0, 0, 6, 0]);
    expect(goal(12, 0, 0)).toBe(0);
  });
});

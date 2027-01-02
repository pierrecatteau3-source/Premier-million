import { describe, expect, it } from "vitest";
import { actions } from "@/domain/actions";
import { risk, weights } from "@/domain/analysis";
import { monthPlan } from "@/domain/quests";
import type { PerPillar, Profile } from "@/domain/types";
import { ledger, manual, profile } from "./helpers";

/** Quatre biens notés à la main, un par pilier. */
const suggest = (values: PerPillar, patch: Partial<Profile>) => {
  const assets = values.map((_, i) => manual({ pillar: (["stocks", "crypto", "realEstate", "other"] as const)[i]! }));
  const movements = assets.flatMap((a, i) => (values[i] ? [{ id: `m${i}`, assetId: a.id, type: "buy" as const, date: "2026-01-05", quantity: 0, amount: values[i]!, fees: 0 }] : []));
  const p = profile(patch);
  const l = ledger({ assets, movements });
  expect(l.pillars()).toEqual(values);
  return actions(values, p, monthPlan({ profile: p }, l), 3);
};
const score = (values: PerPillar): number => risk(weights(values)).score;
const TARGETS: PerPillar = [50, 10, 30, 10];

describe("quoi faire pour équilibrer", () => {
  it("sans cible, propose d'en choisir une, et ce qui baisse le risque", () => {
    const list = suggest([2000, 8000, 0, 0], { monthlySaving: 200 });
    expect(list.map((a) => a.type)).toEqual(["target", "monthly", "move"]);
    expect(list[2]).toMatchObject({ from: 1, amount: 1000 });
    for (const a of list) if ("after" in a) expect(a.after).toBeLessThan(score([2000, 8000, 0, 0]));
  });
  it("ne propose jamais de vendre un morceau d'immobilier", () => {
    expect(suggest([0, 0, 90_000, 0], {}).map((a) => a.type)).toEqual(["target"]);
    expect(suggest([5000, 1000, 80_000, 1000], { targetsChosen: true, targets: TARGETS }).some((a) => a.type === "move")).toBe(false);
  });
  it("avec une cible, dit où verser et quoi déplacer", () => {
    const list = suggest([4000, 4000, 1000, 1000], { targetsChosen: true, targets: TARGETS, monthlySaving: 300 });
    expect(list.map((a) => a.type)).toEqual(["monthly", "move"]);
    expect(list[0]).toMatchObject({ done: false });
    /* 3 000 € de crypto en trop, 2 000 € d'immobilier en moins */
    expect(list[1]).toMatchObject({ from: 1, to: 2, amount: 2000, after: score([4000, 2000, 3000, 1000]) });
  });
  it("sans épargne du mois, dit ce qu'il faut ajouter", () => {
    const [first] = suggest([5000, 1000, 2000, 1000], { targetsChosen: true, targets: TARGETS });
    expect(first).toMatchObject({ type: "add", split: [0, 0, 1000, 0] });
  });
  it("à la cible, ne fait que continuer", () => {
    expect(suggest([5000, 1000, 3000, 1000], { targetsChosen: true, targets: TARGETS, monthlySaving: 100 })).toMatchObject([{ type: "monthly", missing: 0 }]);
    expect(suggest([5000, 1000, 3000, 1000], { targetsChosen: true, targets: TARGETS })).toEqual([]);
  });
  it("rappelle trois mois de dépenses de côté, si on connaît les dépenses", () => {
    expect(suggest([5000, 1000, 3000, 1000], { targetsChosen: true, targets: TARGETS, monthlyExpenses: 1000, emergencyFund: 1800 })).toEqual([{ type: "cushion", months: 3, missing: 1200 }]);
  });
  it("ne dit rien d'un compte vide", () => expect(actions([0, 0, 0, 0], profile(), monthPlan({ profile: profile() }, ledger({})), 3)).toEqual([]));
});

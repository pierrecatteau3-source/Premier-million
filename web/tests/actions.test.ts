import { describe, expect, it } from "vitest";
import { actions } from "@/domain/actions";
import { fallOf, monthsUntil, rateOf } from "@/domain/future";
import { monthPlan } from "@/domain/quests";
import { emptyProgress, type PerPillar, type Profile } from "@/domain/types";
import { ledger, manual, profile } from "./helpers";

/** Quatre biens notés à la main, un par pilier. */
const suggest = (values: PerPillar, patch: Partial<Profile>, flags = 5) => {
  const assets = values.map((_, i) => manual({ pillar: (["stocks", "crypto", "realEstate", "other"] as const)[i]! }));
  const movements = assets.flatMap((a, i) => (values[i] ? [{ id: `m${i}`, assetId: a.id, type: "buy" as const, date: "2026-01-05", quantity: 0, amount: values[i]!, fees: 0 }] : []));
  const p = profile(patch);
  const l = ledger({ assets, movements });
  expect(l.pillars()).toEqual(values);
  return actions(values, { profile: p, progress: { ...emptyProgress(), flags } }, monthPlan({ profile: p }, l));
};
const TARGETS: PerPillar = [50, 10, 30, 10];

describe("quoi faire pour équilibrer", () => {
  it("sans cible, propose d'en choisir une, et ce qui adoucit un krach", () => {
    const list = suggest([2000, 8000, 0, 0], { monthlySaving: 200 });
    expect(list.map((a) => a.type)).toEqual(["target", "monthly", "move"]);
    expect(list[2]).toMatchObject({ from: 1, amount: 1000 });
    for (const a of list) if ("after" in a) expect(a.after.fall).toBeLessThan(fallOf([2000, 8000, 0, 0]));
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
    expect(list[1]).toMatchObject({ from: 1, to: 2, amount: 2000, after: { fall: fallOf([4000, 2000, 3000, 1000]) } });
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
    expect(suggest([5000, 1000, 3000, 1000], { targetsChosen: true, targets: TARGETS, monthlyExpenses: 1000, emergencyFund: 1800 })).toMatchObject([{ type: "cushion", months: 3, missing: 1200 }]);
  });
  it("ne dit rien d'un compte vide", () => expect(actions([0, 0, 0, 0], { profile: profile(), progress: emptyProgress() }, monthPlan({ profile: profile() }, ledger({})))).toEqual([]));
});

describe("équilibrer, selon le chapitre", () => {
  const types = (flags: number, patch: Partial<Profile> = {}) => suggest([2000, 8000, 0, 0], { monthlySaving: 200, monthlyExpenses: 1000, emergencyFund: 1200, ...patch }, flags).map((a) => a.type);
  it("d'abord verser, puis répartir, puis mettre à l'abri", () => {
    expect(types(0)).toEqual(["cushion", "monthly", "target"]);
    expect(types(5)).toEqual(["target", "monthly", "move", "cushion"]);
    expect(types(10)).toEqual(["target", "cushion", "move", "monthly"]);
  });
  it("au premier, rien ne se vend tant qu'on épargne", () => {
    expect(types(0, { targetsChosen: true, targets: TARGETS })).not.toContain("move");
    expect(types(0, { monthlySaving: 0 })).toContain("move");
  });
  it("sans cible, met du stable à l'abri au dernier", () => {
    const to = (flags: number) => suggest([80_000, 0, 20_000, 0], {}, flags).find((a) => a.type === "move");
    expect(to(10)).toMatchObject({ from: 0, to: 3, amount: 10_000 });
  });
  it("demande un mois de côté, puis ce que veut le chapitre", () => {
    const aside = (flags: number, emergencyFund: number) => suggest([5000, 1000, 3000, 1000], { monthlyExpenses: 1000, emergencyFund }, flags).find((a) => a.type === "cushion");
    expect([aside(0, 200), aside(5, 1000), aside(10, 1000)]).toMatchObject([{ months: 1, missing: 800 }, { months: 3, missing: 2000 }, { months: 6, missing: 5000 }]);
    expect(aside(10, 6000)).toBeUndefined();
  });
  it("sans cible, l'épargne suit le repère du chapitre", () => {
    const split = (flags: number) => suggest([8000, 500, 0, 1500], { monthlySaving: 200 }, flags).find((a) => a.type === "monthly");
    /* Au premier, c'est déjà le repère. Au dernier, il manque surtout du stable et de l'immobilier */
    expect(split(0)).toMatchObject({ split: [160, 10, 0, 30] });
    expect(split(10)).toMatchObject({ split: [0, 10, 100, 90] });
  });
});

describe("ce que change un geste", () => {
  const date = (values: PerPillar, aside: number) => monthsUntil(1e6, { value: values.reduce((a, b) => a + b), aside, saving: 1_000, rate: rateOf(values) })!;
  const calm: PerPillar = [10_000, 0, 20_000, 70_000];
  const list = suggest(calm, { targetsChosen: true, targets: TARGETS, monthlySaving: 1_000, monthlyExpenses: 2_000, emergencyFund: 2_000 });
  const after = (type: string) => { const a = list.find((x) => x.type === type)!; return "after" in a ? a.after : null; };
  it("plus d'actions avance la date, et creuse la chute", () => {
    expect(after("monthly")!.months).toBeLessThan(date(calm, 2_000));
    expect(after("move")!.months).toBeLessThan(date(calm, 2_000));
    expect(after("move")!.fall).toBeGreaterThan(fallOf(calm));
  });
  it("remplir l'argent de côté recule un peu la date, sans toucher à la chute", () => {
    expect(after("cushion")!.months! - date(calm, 2_000)).toBeGreaterThanOrEqual(0);
    expect(after("cushion")!.months! - date(calm, 2_000)).toBeLessThan(6);
    expect(after("cushion")!.fall).toBe(fallOf(calm));
  });
});

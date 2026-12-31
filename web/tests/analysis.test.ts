import { describe, expect, it } from "vitest";
import { balance, climb, monthsTo, monthsUntil, pathTo, project, risk, weights } from "@/domain/analysis";
import { addDays, endOfMonth, isIsoDate, longDate, monthsBefore } from "@/domain/dates";
import { eur, percent, readNumber, signed } from "@/domain/format";
import { monthPlan } from "@/domain/quests";
import { streak } from "@/domain/streak";
import { DEFAULT_TARGETS } from "@/domain/types";
import { buy, facts, ledger, manual, market, profile } from "./helpers";

const months = (list: string) => list.split(" ").map((x) => ({ month: x.replace("!", ""), net: x.endsWith("!") ? 0 : 100 }));

describe("série de versements", () => {
  it("compte les mois d'affilée", () => expect(streak(months("2026-10 2026-11 2026-12"), "2026-12")).toMatchObject({ current: 3, best: 3, thisMonthDone: true }));
  it("ne casse pas la série tant que le mois n'est pas fini", () => expect(streak(months("2026-10 2026-11"), "2026-12")).toMatchObject({ current: 2, thisMonthDone: false }));
  it("un joker par an couvre un mois manqué", () => expect(streak(months("2026-01 2026-03 2026-04"), "2026-04")).toMatchObject({ current: 3, jokerUsed: true }));
  it("deux mois manqués de suite cassent la série", () => expect(streak(months("2026-01 2026-04"), "2026-04")).toMatchObject({ current: 1, best: 1, jokerUsed: false }));
  it("deux mois manqués la même année aussi", () => expect(streak(months("2026-01 2026-03 2026-05"), "2026-05").current).toBe(1));
  it("un joker neuf chaque année", () => expect(streak(months("2025-10 2025-12 2026-01 2026-03"), "2026-03").current).toBe(4));
});

describe("analyse", () => {
  it("le risque reprend la formule de l'ancienne appli", () => {
    expect(risk(weights([26096, 3261, 16200, 0])).score).toBe(32);
    expect(risk([0, 0, 0, 0]).score).toBe(0);
  });
  it("dit ce qu'il manque à chaque pilier, sans rien vendre", () => {
    const b = balance([4500, 0, 3000, 1000], DEFAULT_TARGETS, 300);
    expect(b.missing).toEqual([0, 1500, 0, 0]);
    expect(b.monthly).toEqual([0, 300, 0, 0]);
    expect(b.balanced).toBe(false);
  });
  it("ignore un pilier dont la cible est zéro", () => expect(balance([100, 50, 0, 0], [100, 0, 0, 0], 100).missing).toEqual([0, 0, 0, 0]));
  it("projette comme l'ancienne appli, et avoue quand on n'arrive jamais", () => {
    expect(Math.round(project(0, 100, 1))).toBe(1245);
    expect(monthsUntil(1000, 1000, 0)).toBe(0);
    expect(monthsUntil(1e6, 0, 0)).toBeNull();
    /* L'argent de côté rapproche du but, sans rapporter : 8 000 € de côté, il reste 2 000 € à placer */
    expect(monthsTo(10_000, 8_000, { emergencyFund: 8_000, monthlySaving: 500 })).toBe(monthsUntil(2_000, 0, 500));
    expect(monthsTo(10_000, 10_000, { emergencyFund: 10_000, monthlySaving: 0 })).toBe(0);
  });
  it("trace la route avec l'épargne et le rendement choisis", () => {
    const flat = pathTo(12_000, 0, 1000, 0);
    expect(flat).toMatchObject({ months: 12, grown: flat.saved });
    expect(flat.grown).toHaveLength(6);
    expect(pathTo(100, 100, 0, 0.06).months).toBe(0);
    const never = pathTo(1e6, 0, 0, 0.06);
    expect([never.months, never.grown.length]).toEqual([null, 41]);
    expect(pathTo(20_000, 10_000, 0, 0.12).grown[1]).toBeCloseTo(10_000 * 1.01 ** 12);
  });
  it("place les drapeaux", () => {
    expect(climb(0, 1e6)).toMatchObject({ previous: null, next: 1000, part: 0 });
    expect(climb(37_500, 1e6)).toMatchObject({ previous: 25_000, next: 50_000, part: 0.5 });
    expect(climb(2e6, 1e6)).toMatchObject({ previous: 1e6, next: null, part: 1 });
  });
});

describe("quêtes du mois", () => {
  const a = manual({ pillar: "stocks", kind: "fund" });
  const c = manual({ pillar: "crypto", kind: "crypto" });
  const p = { profile: profile({ monthlySaving: 550, targetsChosen: true }) };
  it("n'existent pas tant que la répartition n'est pas choisie", () => {
    const plan = monthPlan({ profile: profile({ monthlySaving: 550 }) }, ledger({ assets: [a], movements: [buy(a, "2026-11-01", 4500)] }));
    expect(plan).toMatchObject({ chosen: false, quests: [], missing: [0, 0, 0, 0], monthly: [0, 0, 0, 0], balanced: false });
  });
  it("comptent ce qui manque sur l'île d'aujourd'hui", () => {
    const all = { assets: [a, c], movements: [buy(a, "2026-11-01", 4500)] };
    expect(monthPlan(p, ledger(all)).missing[1]).toBeCloseTo(1500, 6);
    expect(monthPlan(p, ledger({ ...all, movements: [...all.movements, buy(c, "2026-12-05", 600)] })).missing[1]).toBeCloseTo(900, 6);
  });
  it("se finissent quand le versement prévu est fait, et ne bougent pas pendant le mois", () => {
    const before = monthPlan(p, ledger({ assets: [a, c], movements: [buy(a, "2026-11-01", 4500)] }));
    expect(before.quests).toEqual([2, 1, 3]);
    const after = monthPlan(p, ledger({ assets: [a, c], movements: [buy(a, "2026-11-01", 4500), buy(c, "2026-12-05", before.monthly[1])] }));
    expect(after.monthly).toEqual(before.monthly);
    expect(after.done).toEqual([false, true, false, false]);
  });
  it("découpent toute l'épargne du mois, sans perdre un euro", () => {
    for (const saving of [0, 3, 10, 12.5, 400, 650, 1337])
      for (const values of [[0, 0, 0, 0], [14321, 2677, 22800, 1910], [1, 0, 0, 0], [45, 15, 30, 10]] as const) {
        const { monthly } = balance([...values], DEFAULT_TARGETS, saving);
        expect(monthly.reduce((a, b) => a + b, 0)).toBeCloseTo(saving, 6);
        expect(Math.min(...monthly)).toBeGreaterThanOrEqual(0);
      }
  });
  it("n'existent pas sur une île vide", () => expect(monthPlan(facts(p), ledger({}, market())).quests).toEqual([]));
});

describe("dates et nombres", () => {
  it("restent justes aux bords", () => {
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
    expect(endOfMonth("2024-02")).toBe("2024-02-29");
    expect(monthsBefore("2026-08-31", 6)).toBe("2026-02-28");
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(longDate("2026-01-01")).toBe("1er janvier 2026");
  });
  it("se lisent et s'écrivent à la française", () => {
    expect(readNumber("1 200,50 €")).toBe(1200.5);
    expect(readNumber("12abc")).toBeNull();
    expect(readNumber("")).toBeNull();
    expect(eur(-0.2)).toBe("0\u00a0€");
    expect(signed(-1200)).toBe("−1\u00a0200\u00a0€");
    expect(percent(-0.0001)).toBe("+0,0\u00a0%");
  });
});

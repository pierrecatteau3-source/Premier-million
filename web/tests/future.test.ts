import { describe, expect, it } from "vitest";
import { afterStorm, BASE_RATE, fallOf, grow, inTodaysMoney, monthsToward, monthsUntil, monthsUntilReal, rateOf, recovery, savingFor, scenarios, yearly, YEARS } from "@/domain/future";

const base = { value: 10_000, aside: 2_000, saving: 200, rate: BASE_RATE };

describe("Le futur", () => {
  it("part d'aujourd'hui, et ne suppose aucun rendement à l'argent de côté", () => {
    expect(YEARS[0]).toBe(0);
    expect(grow(base, 0)).toBe(12_000);
    expect(grow({ ...base, value: 0, saving: 0 }, 30)).toBe(2_000);
  });
  it("ajoute l'épargne de chaque mois, puis ce qu'elle rapporte", () => {
    expect(grow(base, 1, 0)).toBe(12_000 + 12 * 200);
    expect(grow({ ...base, aside: 0, saving: 0 }, 1)).toBeCloseTo(10_000 * (1 + BASE_RATE / 12) ** 12);
    expect(grow(base, 10)).toBeGreaterThan(grow(base, 10, 0));
  });
  it("dit dans combien de mois un total est atteint, d'accord avec la projection", () => {
    expect(monthsUntil(12_000, base)).toBe(0);
    const months = monthsUntil(50_000, base)!;
    const years = Math.ceil(months / 12);
    expect(grow(base, years)).toBeGreaterThanOrEqual(50_000);
    expect(grow(base, years - 1)).toBeLessThan(50_000);
  });
  it("avoue quand on n'y arrive pas", () => {
    expect(monthsUntil(1e6, { ...base, value: 0, aside: 500, saving: 0 })).toBeNull();
    expect(monthsUntil(100, { ...base, value: 100, aside: 0 })).toBe(0);
  });
  it("se dessine année par année, du même pas que la date", () => expect(yearly(base, 2)).toEqual([0, 1, 2].map((y) => grow(base, y))));
  it("dit combien verser pour y être à temps", () => {
    const saving = savingFor(1e6, base, 30);
    expect(saving % 50).toBe(0);
    expect(monthsUntil(1e6, { ...base, saving })).toBeLessThanOrEqual(360);
    expect(monthsUntil(1e6, { ...base, saving: saving - 50 })).toBeGreaterThan(360);
    expect(savingFor(12_000, { ...base, rate: 0 }, 1)).toBe(0);
  });
});

describe("Ce que rapporte une répartition", () => {
  it("suit ce qu'elle contient : un livret ne monte pas comme des actions", () => {
    expect(rateOf([1_000, 0, 0, 0])).toBeCloseTo(0.07);
    expect(rateOf([0, 0, 0, 500])).toBeCloseTo(0.025);
    expect(rateOf([500, 0, 500, 0])).toBeCloseTo(0.055);
    expect(rateOf([0, 0, 0, 0])).toBe(BASE_RATE);
  });
  it("donne trois scénarios, du plus prudent au meilleur", () => {
    const [low, middle, high] = scenarios([8_000, 500, 0, 1_500]).map((s) => s.rate) as [number, number, number];
    expect(middle).toBeCloseTo(rateOf([8_000, 500, 0, 1_500]));
    expect(low).toBeLessThan(middle);
    expect(high - middle).toBeCloseTo(middle - low);
  });
  it("garde la même date quand l'épargne suit la même répartition, et la rapproche quand elle va vers ce qui rapporte plus", () => {
    const calm = [0, 0, 0, 20_000] as [number, number, number, number];
    const same = monthsToward(1e5, calm, 0, () => [0, 0, 0, 300]);
    expect(same).toBe(monthsUntil(1e5, { value: 20_000, aside: 0, saving: 300, rate: rateOf(calm) }));
    expect(monthsToward(1e5, calm, 0, () => [300, 0, 0, 0])).toBeLessThan(same!);
  });
});

describe("La hausse des prix", () => {
  it("rogne une somme lointaine, et repousse le vrai million", () => {
    expect(inTodaysMoney(1e6, 0)).toBe(1e6);
    expect(inTodaysMoney(1e6, 240)).toBeCloseTo(1e6 / 1.02 ** 20);
    const rich = { value: 100_000, aside: 0, saving: 1_500, rate: 0.06 };
    expect(monthsUntilReal(1e6, rich)).toBeGreaterThan(monthsUntil(1e6, rich)!);
    expect(monthsUntilReal(1e6, { ...rich, saving: 0, rate: 0.01 })).toBeNull();
  });
});

describe("La tempête", () => {
  it("frappe chaque pilier selon sa nature", () => expect(afterStorm([1_000, 1_000, 1_000, 1_000])).toBeCloseTo(700 + 400 + 950 + 1_000));
  it("se lit aussi en part des placements", () => expect([fallOf([1_000, 0, 0, 1_000]), fallOf([0, 0, 0, 0])]).toEqual([0.15, 0]));
  it("se répare plus vite en continuant de verser, et moins vite en vendant", () => {
    const [sell, wait, keep] = recovery([10_000, 0, 0, 0], 200).map((w) => w.months!);
    expect(keep).toBeLessThan(wait!);
    expect(wait).toBeLessThan(sell!);
  });
  it("ne propose pas de continuer à verser à qui ne verse rien", () => expect(recovery([10_000, 0, 0, 0], 0).map((w) => w.id)).toEqual(["sell", "wait"]));
});

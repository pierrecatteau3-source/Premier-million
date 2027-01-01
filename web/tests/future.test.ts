import { describe, expect, it } from "vitest";
import { afterStorm, BASE_RATE, grow, monthsUntil, recovery, YEARS } from "@/domain/future";

const base = { value: 10_000, aside: 2_000, saving: 200 };

describe("Le futur", () => {
  it("part d'aujourd'hui, et ne suppose aucun rendement à l'argent de côté", () => {
    expect(YEARS[0]).toBe(0);
    expect(grow(base, 0)).toBe(12_000);
    expect(grow({ value: 0, aside: 2_000, saving: 0 }, 30)).toBe(2_000);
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
  it("avoue quand on n'y arrive pas", () => expect(monthsUntil(1e6, { value: 0, aside: 500, saving: 0 })).toBeNull());
});

describe("La tempête", () => {
  it("frappe chaque pilier selon sa nature", () => expect(afterStorm([1_000, 1_000, 1_000, 1_000])).toBeCloseTo(700 + 400 + 950 + 1_000));
  it("se répare plus vite en continuant de verser, et moins vite en vendant", () => {
    const [sell, wait, keep] = recovery([10_000, 0, 0, 0], 200).map((w) => w.months!);
    expect(keep).toBeLessThan(wait!);
    expect(wait).toBeLessThan(sell!);
  });
  it("ne propose pas de continuer à verser à qui ne verse rien", () => expect(recovery([10_000, 0, 0, 0], 0).map((w) => w.id)).toEqual(["sell", "wait"]));
});

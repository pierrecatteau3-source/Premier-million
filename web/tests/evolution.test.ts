import { describe, expect, it } from "vitest";
import { evolution, result, priceEvolution, recentNeeds, usualSaving, yearlyReturn } from "@/domain/evolution";
import type { Recent } from "@/domain/types";
import { asset, buy, estimate, income, ledger, manual, market, quote, sell, series } from "./helpers";

const CW8 = "equity:CW8.PA";
const TODAY = "2026-12-29";
const time = (text: string): number => new Date(text).getTime();
const NOW = time(`${TODAY}T15:00`);
const days: [string, number][] = [["2025-12-29", 80], ["2026-11-27", 98], ["2026-12-21", 100], ["2026-12-22", 102], ["2026-12-23", 104], ["2026-12-24", 106], ["2026-12-28", 110]];
const recent = (points: [string, number][], o: Partial<Recent> = {}): Recent => ({ instrument: CW8, currency: "EUR", points: points.map(([t, v]) => [time(t), v]), fetchedAt: 0, ...o });
const live = { ...quote(CW8, 112, TODAY), at: time(`${TODAY}T14:45`) };
const lately = recent([["2026-12-28T09:00", 107], ["2026-12-28T16:00", 109], ["2026-12-29T09:00", 111], ["2026-12-29T14:30", 113]]);

describe("ce qu'une période a rapporté", () => {
  it("ne prend jamais un versement pour un gain", () => {
    const a = asset();
    const l = ledger({ assets: [a], movements: [buy(a, "2025-01-02", 800, 10), buy(a, "2026-12-22", 1020, 10)] }, market({ series: [series(CW8, days)] }), TODAY);
    const e = evolution(l, "month", NOW)!;
    expect(e).toMatchObject({ whole: false, hourly: false, start: 980, put: 1020, income: 0 });
    expect(e.gain).toBeCloseTo(2200 - 980 - 1020);
    expect(e.ratio).toBeCloseTo(200 / 2000);
    expect(e.points[0]).toMatchObject({ date: "2026-11-29", value: 980, base: 980, gain: 0 });
    expect(e.points.at(-1)).toMatchObject({ date: TODAY, value: 2200, base: 2000 });
  });

  it("compte aussi le premier achat, et tombe d'accord avec le total", () => {
    const [a, h] = [asset(), manual()];
    const l = ledger({ assets: [a, h], movements: [buy(a, "2026-11-27", 980, 10, { fees: 5 }), sell(a, "2026-12-23", 208, 2), buy(h, "2026-12-01", 5000), income(h, "2026-12-24", 40)], estimates: [estimate(h, "2026-12-28", 5200)] }, market({ series: [series(CW8, days)] }), TODAY);
    for (const period of ["year", "all"] as const) {
      const e = evolution(l, period, NOW)!;
      expect(e.whole).toBe(true);
      expect(e.gain).toBeCloseTo(l.gainAt(TODAY));
      expect(e.put).toBeCloseTo(l.investedAt(TODAY));
      expect(e.income).toBeCloseTo(40);
      expect(e.ratio).toBeCloseTo(l.gainAt(TODAY) / l.investedAt(TODAY));
    }
  });

  it("donne le même bilan sans dessiner la courbe", () => {
    const [a, h] = [asset(), manual()];
    const l = ledger({ assets: [a, h], movements: [buy(a, "2024-11-27", 700, 10, { fees: 5 }), sell(a, "2026-12-23", 208, 2, { fees: 1 }), buy(h, "2025-12-01", 5000), income(h, "2026-12-24", 40)] }, market({ series: [series(CW8, days)], quotes: [live], recent: [lately] }), TODAY);
    for (const period of ["day", "month", "year", "all"] as const) {
      const { start, gain, ratio, put, income: received, fees } = evolution(l, period, NOW)!;
      expect(result(l, period, NOW)).toEqual({ start, gain, ratio, put, income: received, fees });
    }
  });

  it("repart du bon jour, même quand la courbe saute des jours", () => {
    const a = asset();
    const l = ledger({ assets: [a], movements: [buy(a, "2020-01-02", 500, 10)] }, market({ series: [series(CW8, days)] }), TODAY);
    expect(evolution(l, "year", NOW)!.points[0]).toMatchObject({ date: "2025-12-29", value: 800 });
  });

  it("n'invente rien sans achat, ni un pourcentage sur rien", () => {
    expect(evolution(ledger({}, market(), TODAY), "all", NOW)).toBeNull();
    const h = manual();
    const l = ledger({ assets: [h], movements: [income(h, "2026-12-01", 30)] }, market(), TODAY);
    expect(evolution(l, "all", NOW)).toMatchObject({ gain: 30, ratio: null });
  });
});

describe("un jour, et les tout premiers jours", () => {
  const a = asset();
  const held = { assets: [a], movements: [buy(a, "2026-01-05", 900, 10)] };

  it("suit les cours au quart d'heure, et finit sur la valeur affichée partout", () => {
    const e = evolution(ledger(held, market({ series: [series(CW8, days)], quotes: [live], recent: [lately] }), TODAY), "day", NOW)!;
    const at = (t: string) => e.points.find((p) => p.at === time(t))!.value;
    expect(e.hourly).toBe(true);
    expect(e.points).toHaveLength(97);
    expect(at("2026-12-28T15:00")).toBe(1070);
    expect(at("2026-12-28T20:00")).toBe(1090);
    expect(at("2026-12-29T10:00")).toBe(1110);
    expect(at("2026-12-29T14:45")).toBe(1120);
    expect(e.points.at(-1)).toMatchObject({ at: NOW, value: 1120, gain: 50 });
    expect(e.high.value).toBe(1130);
  });

  it("se contente des clôtures sans cours à l'heure, sans jamais tomber à zéro", () => {
    const e = evolution(ledger(held, market({ series: [series(CW8, days)] }), TODAY), "day", NOW)!;
    expect(Math.min(...e.points.map((p) => p.value))).toBe(1060);
    expect(e.points.at(-1)!.value).toBe(1100);
    const fresh = ledger({ assets: [a], movements: [buy(a, TODAY, 1120, 10)] }, market(), TODAY);
    expect(evolution(fresh, "day", NOW)!.points.every((p) => p.value === 1120)).toBe(true);
  });

  it("préfère une clôture à un cours à l'heure plus vieux qu'elle", () => {
    const stale = recent([["2026-12-22T10:00", 50]]);
    const e = evolution(ledger(held, market({ series: [series(CW8, days)], recent: [stale] }), TODAY), "day", NOW)!;
    expect(e.points[0]!.value).toBe(1060);
  });

  it("montre une courbe à l'heure dès le premier jour, sur toutes les périodes", () => {
    const l = ledger({ assets: [a], movements: [buy(a, "2026-12-28", 1070, 10)] }, market({ series: [series(CW8, days)], quotes: [live], recent: [lately] }), TODAY);
    for (const period of ["month", "year", "all"] as const) {
      const e = evolution(l, period, NOW)!;
      expect(e).toMatchObject({ hourly: true, whole: true, put: 1070 });
      expect(e.gain).toBeCloseTo(50);
    }
  });

  it("ne demande que les cours détenus dans la semaine", () => {
    const [b, c, h] = [asset({ instrument: "crypto:BTC" }), asset({ instrument: "crypto:ETH" }), manual()];
    const l = ledger({ assets: [a, b, c, h], movements: [...held.movements, buy(b, "2026-01-05", 10, 1), sell(b, "2026-02-05", 10, 1), buy(c, "2026-01-05", 10, 1), sell(c, "2026-12-27", 10, 1), buy(h, "2026-01-05", 10)] }, market(), TODAY);
    expect(recentNeeds(l)).toEqual([CW8, "crypto:ETH"]);
  });
});

describe("les frais, le rendement par an et l'épargne habituelle", () => {
  const h = manual();
  it("ne compte que les frais de la période", () => {
    const a = asset();
    const l = ledger({ assets: [a], movements: [buy(a, "2025-01-02", 800, 10, { fees: 4 }), buy(a, "2026-12-22", 1020, 10, { fees: 3 })] }, market({ series: [series(CW8, days)] }), TODAY);
    expect(["month", "all"].map((p) => evolution(l, p as "month" | "all", NOW)!.fees)).toEqual([3, 7]);
  });

  it("retrouve le rendement qui explique la valeur d'aujourd'hui", () => {
    const l = ledger({ assets: [h], movements: [buy(h, "2025-12-29", 1000)], estimates: [estimate(h, TODAY, 1100)] }, market(), TODAY);
    expect(yearlyReturn(l)).toBeCloseTo(0.1, 6);
    const twice = ledger({ assets: [h], movements: [buy(h, "2024-12-29", 1000), buy(h, "2025-12-29", 1000)], estimates: [estimate(h, TODAY, 2310)] }, market(), TODAY);
    expect(yearlyReturn(twice)).toBeCloseTo(0.1, 3);
  });

  it("se tait quand c'est trop tôt, ou quand la date et le prix manquent", () => {
    expect(yearlyReturn(ledger({ assets: [h], movements: [buy(h, "2026-12-01", 1000)] }, market(), TODAY))).toBeNull();
    const [vague, free] = [manual({ dateUnknown: true }), manual({ costUnknown: true })];
    expect(yearlyReturn(ledger({ assets: [vague, free], movements: [buy(vague, "2020-01-01", 10), buy(free, "2020-01-01", 10)] }, market(), TODAY))).toBeNull();
  });

  it("devine l'épargne du mois avec les fichiers seulement, et seulement si elle est régulière", () => {
    const a = asset();
    const monthly = (months: string[], amount: number) => months.map((m, i) => buy(a, `${m}-05`, amount, 1, { externalId: `xtb:${i}` }));
    const of = (movements: ReturnType<typeof monthly>) => usualSaving(ledger({ assets: [a], movements }, market(), TODAY));
    expect(of(monthly(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11"], 203))).toBe(200);
    expect(of([...monthly(["2026-08", "2026-09", "2026-10"], 200), buy(a, "2026-10-20", 3000, 1, { externalId: "xtb:gros" })])).toBe(200);
    expect(of(monthly(["2026-10", "2026-11"], 200))).toBeNull();
    expect(of(monthly(["2026-08", "2026-09", "2026-10"], 200).map((m) => ({ ...m, externalId: undefined })))).toBeNull();
  });
});

describe("le cours d'une part", () => {
  it("se lit à côté du prix moyen payé, avec les achats et les ventes", () => {
    const a = asset();
    const l = ledger({ assets: [a], movements: [buy(a, "2026-11-27", 980, 10), buy(a, "2026-12-22", 1020, 10), sell(a, "2026-12-24", 530, 5)] }, market({ series: [series(CW8, days)] }), TODAY);
    const e = priceEvolution(l, a, "all", NOW)!;
    expect(e.points[0]).toMatchObject({ value: 98, base: 98 });
    expect(e.points.at(-1)).toMatchObject({ value: 110, base: 100 });
    expect(e.ratio).toBeCloseTo(110 / 98 - 1);
    expect(e.marks.map((m) => [m.type, m.value])).toEqual([["buy", 98], ["buy", 102], ["sell", 106]]);
  });

  it("compte en parts d'aujourd'hui après une division", () => {
    const a = asset({ instrument: "equity:NVDA" });
    const s = series("equity:NVDA", [["2024-06-03", 100], ["2024-06-11", 120]], { splits: [["2024-06-10", 10]] });
    const l = ledger({ assets: [a], movements: [buy(a, "2024-05-01", 900, 1)] }, market({ series: [s] }), "2024-06-12");
    const e = priceEvolution(l, a, "all", time("2024-06-12T15:00"))!;
    expect(e.points.at(-1)).toMatchObject({ value: 120, base: 90 });
    expect(e.marks[0]!.value).toBe(90);
  });
});

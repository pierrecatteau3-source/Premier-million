import { describe, expect, it } from "vitest";
import { againstWorld, priceCurve, worstFall, WORLD_FUND, years } from "@/domain/detail";
import { nextBuy } from "@/domain/evolution";
import { asset, buy, estimate, income, ledger, manual, market, sell, series } from "./helpers";

const TODAY = "2026-12-29";
const NOW = new Date(`${TODAY}T15:00`).getTime();
const AI = "equity:AI.PA";
const WORLD = WORLD_FUND.instrument!;
const share = (o = {}) => asset({ name: "Air Liquide", kind: "stock", instrument: AI, ...o });

describe("Année par année", () => {
  const prices = market({ series: [series(AI, [["2024-06-03", 100], ["2024-12-31", 110], ["2025-12-31", 99], ["2026-12-28", 120]])] });
  it("découpe toute l'histoire, et retombe sur le gain total", () => {
    const a = share();
    const l = ledger({ assets: [a], movements: [buy(a, "2024-06-03", 1_000, 10), buy(a, "2025-12-31", 990, 10), income(a, "2026-05-04", 30)] }, prices, TODAY);
    const { list, undated } = years(l);
    expect(list.map((y) => [y.year, y.put, y.income, y.gain])).toEqual([[2026, 0, 30, 450], [2025, 990, 0, -110], [2024, 1_000, 0, 100]]);
    expect(list[1]!.ratio).toBeCloseTo(-110 / 2_090);
    expect(list.reduce((sum, y) => sum + y.gain, undated)).toBeCloseTo(l.gainAt(TODAY));
  });
  it("met à part un gain dont la date manque", () => {
    const [a, b] = [share(), share({ name: "Vieux", dateUnknown: true, createdAt: TODAY })];
    const { list, undated } = years(ledger({ assets: [a, b], movements: [buy(a, "2026-12-28", 1_200, 10), buy(b, "2025-12-28", 600, 10)] }, prices, TODAY));
    expect([list.length, list[0]!.put, undated]).toEqual([1, 1_200, 600]);
  });
  it("ne dit rien d'un compte vide", () => expect(years(ledger({}, market(), TODAY))).toEqual({ list: [], undated: 0 }));
});

describe("La pire baisse vécue", () => {
  const path = (points: [string, number][]) => market({ series: [series(AI, points)] });
  const falling: [string, number][] = [["2026-01-05", 100], ["2026-03-02", 120], ["2026-04-01", 90], ["2026-06-01", 121], ["2026-12-28", 130]];
  it("se mesure du plus haut au plus bas, et dit quand c'était rattrapé", () => {
    const a = share();
    const fall = worstFall(ledger({ assets: [a], movements: [buy(a, "2026-01-05", 1_000, 10)] }, path(falling), TODAY))!;
    expect(fall.depth).toBeCloseTo(0.25);
    expect(fall).toMatchObject({ from: "2026-03-02", low: "2026-04-01", back: "2026-06-01" });
  });
  it("ne prend pas un versement pour une remontée, ni un retrait pour une chute", () => {
    const a = share();
    const moves = [buy(a, "2026-01-05", 1_000, 10), buy(a, "2026-04-02", 9_000, 100), sell(a, "2026-07-01", 12_100, 100)];
    expect(worstFall(ledger({ assets: [a], movements: moves }, path(falling), TODAY))!.depth).toBeCloseTo(0.25);
  });
  it("se tait sans recul, ou quand rien n'a baissé", () => {
    const a = share();
    expect(worstFall(ledger({ assets: [a], movements: [buy(a, "2026-12-01", 1_000, 10)] }, path(falling), TODAY))).toBeNull();
    const h = manual();
    expect(worstFall(ledger({ assets: [h], movements: [buy(h, "2026-01-05", 1_000)], estimates: [estimate(h, TODAY, 1_100)] }, market(), TODAY))).toBeNull();
  });
  it("dit quand elle n'est pas encore rattrapée", () => {
    const a = share();
    expect(worstFall(ledger({ assets: [a], movements: [buy(a, "2026-01-05", 1_000, 10)] }, path(falling.slice(0, 3)), TODAY))!.back).toBeNull();
  });
});

describe("Et si tout était dans un fonds monde", () => {
  const prices = market({ series: [series(AI, [["2026-01-05", 100], ["2026-06-01", 80], ["2026-12-28", 120]]), series(WORLD, [["2026-01-05", 400], ["2026-06-01", 500], ["2026-12-28", 600]])] });
  it("rejoue les mêmes versements aux mêmes dates", () => {
    const a = share();
    const l = ledger({ assets: [a], movements: [buy(a, "2026-01-05", 1_000, 10), buy(a, "2026-06-01", 1_000, 12.5)] }, prices, TODAY);
    const v = againstWorld(l, NOW)!;
    expect(v.mine.gain).toBeCloseTo(22.5 * 120 - 2_000);
    expect(v.world.gain).toBeCloseTo((1_000 / 400 + 1_000 / 500) * 600 - 2_000);
    expect(v.points.at(-1)).toMatchObject({ value: 2_700, base: 2_700 });
    expect(v.mine.yearly).not.toBeNull();
  });
  it("ne retire jamais plus que ce que le fonds aurait valu", () => {
    const a = share();
    const l = ledger({ assets: [a], movements: [buy(a, "2026-01-05", 1_000, 10), sell(a, "2026-06-02", 5_000, 9)] }, prices, TODAY);
    expect(againstWorld(l, NOW)!.world.gain).toBeCloseTo(250);
  });
  it("laisse de côté ce qui n'a pas de cours, pas de prix ou pas de date", () => {
    const [a, h, old] = [share(), manual(), share({ name: "Vieux", dateUnknown: true })];
    const l = ledger({ assets: [a, h, old], movements: [buy(a, "2026-01-05", 1_000, 10), buy(h, "2026-01-05", 90_000), buy(old, "2026-01-05", 7_000, 70)] }, prices, TODAY);
    expect(againstWorld(l, NOW)!.mine.gain).toBeCloseTo(200);
  });
  it("attend le cours, deux mois de recul, et autre chose que ce fonds", () => {
    const a = share();
    const only = market({ series: [series(AI, [["2026-01-05", 100], ["2026-12-28", 120]])] });
    expect(againstWorld(ledger({ assets: [a], movements: [buy(a, "2026-01-05", 1_000, 10)] }, only, TODAY), NOW)).toBeNull();
    expect(againstWorld(ledger({ assets: [a], movements: [buy(a, "2026-12-05", 1_000, 10)] }, prices, TODAY), NOW)).toBeNull();
    const same = asset({ instrument: WORLD });
    expect(againstWorld(ledger({ assets: [same], movements: [buy(same, "2026-01-05", 1_000, 2)] }, prices, TODAY), NOW)).toBeNull();
  });
});

describe("Le prix d'une part", () => {
  const prices = market({ series: [series(AI, [["2026-01-05", 100], ["2026-06-01", 80], ["2026-12-28", 120]])] });
  it("porte les achats, les ventes et le prix payé en moyenne", () => {
    const a = share();
    const l = ledger({ assets: [a], movements: [buy(a, "2026-01-05", 1_000, 10), buy(a, "2026-06-01", 800, 10), sell(a, "2026-12-28", 600, 5)] }, prices, TODAY);
    const c = priceCurve(l, a, "all", NOW)!;
    expect(c.points[0]).toMatchObject({ value: 100, base: 100, gain: 0 });
    expect(c.points.at(-1)).toMatchObject({ value: 120, base: 90 });
    expect(c.points.at(-1)!.gain).toBeCloseTo(15 * 30);
    expect(c.marks.map((m) => [m.type, Math.round(m.value)])).toEqual([["buy", 100], ["buy", 80], ["sell", 120]]);
  });
  it("réunit les achats trop serrés, à leur prix moyen", () => {
    const a = share();
    const l = ledger({ assets: [a], movements: [buy(a, "2026-01-05", 1_000, 10), buy(a, "2026-06-01", 800, 10), buy(a, "2026-06-02", 2_700, 30)] }, prices, TODAY);
    const { marks } = priceCurve(l, a, "all", NOW)!;
    expect(marks).toHaveLength(2);
    expect(marks[1]!.value).toBeCloseTo(3_500 / 40);
  });
  it("tait ce qu'on ne sait pas, et n'existe pas sans cours", () => {
    const old = share({ costUnknown: true, dateUnknown: true });
    expect(priceCurve(ledger({ assets: [old], movements: [buy(old, "2026-01-05", 1, 10)] }, prices, TODAY), old, "year", NOW)).toMatchObject({ paid: false, marks: [] });
    const a = share();
    expect(priceCurve(ledger({ assets: [a], movements: [buy(a, "2026-01-05", 1_000, 10)] }, market(), TODAY), a, "all", NOW)).toBeNull();
  });
});

describe("Ce que « J'ai versé » propose", () => {
  const [world, coin] = [asset({ name: "Monde" }), asset({ name: "Bitcoin", pillar: "crypto", kind: "crypto", instrument: "crypto:BTC" })];
  const next = (movements: ReturnType<typeof buy>[], saving = 0) => {
    const n = nextBuy(ledger({ assets: [world, coin], movements }, market(), TODAY), saving)!;
    return n.assets.map((a) => [a.name, n.amountFor(a)]);
  };
  const regular = [buy(world, "2026-10-05", 300, 3), buy(world, "2026-11-05", 310.4, 3), buy(coin, "2026-10-08", 50, 1), buy(coin, "2026-11-08", 50, 1)];
  it("le placement dont c'est le tour, et son montant habituel", () => {
    expect(next(regular)).toEqual([["Bitcoin", 50], ["Monde", 310]]);
    expect(next([...regular, buy(coin, "2026-12-08", 50, 1)])[0]).toEqual(["Monde", 310]);
  });
  it("l'épargne du mois après un seul achat : la mise de départ ne se refait pas", () => {
    expect(next([buy(world, "2026-11-05", 9_000, 90)], 400)).toEqual([["Monde", 400]]);
    expect(next([buy(world, "2026-11-05", 9_000, 90), buy(coin, "2026-12-08", 150, 1)], 400)[0]).toEqual(["Monde", 250]);
  });
  it("rien sans placement", () => expect(nextBuy(ledger({}, market(), TODAY), 300)).toBeNull());
});

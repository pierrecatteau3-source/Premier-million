import { describe, expect, it } from "vitest";
import { firstOversold } from "@/domain/valuation";
import { asset, buy, estimate, income, ledger, manual, market, quote, sell, series } from "./helpers";

const CW8 = "equity:CW8.PA";
const week: [string, number][] = [["2026-12-21", 100], ["2026-12-22", 102], ["2026-12-23", 104], ["2026-12-24", 106], ["2026-12-28", 110]];

describe("valeur d'un jour", () => {
  it("multiplie la quantité par la clôture du jour", () => {
    const a = asset();
    const l = ledger({ assets: [a], movements: [buy(a, "2026-12-21", 1000, 10)] }, market({ series: [series(CW8, week)] }));
    expect(l.totalAt("2026-12-23")).toBe(1040);
    expect(l.investedAt("2026-12-23")).toBe(1000);
    expect(l.gainAt("2026-12-23")).toBe(40);
  });

  it("garde le dernier cours connu le week-end", () => {
    const a = asset();
    const l = ledger({ assets: [a], movements: [buy(a, "2026-12-21", 1000, 10)] }, market({ series: [series(CW8, week)] }));
    expect(l.totalAt("2026-12-26")).toBe(1060);
    expect(l.totalAt("2026-12-27")).toBe(1060);
  });

  it("ne compte rien avant le premier achat", () => {
    const a = asset();
    const l = ledger({ assets: [a], movements: [buy(a, "2026-12-23", 1040, 10)] }, market({ series: [series(CW8, week)] }));
    expect(l.totalAt("2026-12-22")).toBe(0);
  });

  it("corrige toute la courbe quand on ajoute un achat ancien", () => {
    const a = asset();
    const m = market({ series: [series(CW8, week)] });
    const recent = buy(a, "2026-12-24", 1060, 10);
    const old = buy(a, "2026-12-21", 500, 5);
    expect(ledger({ assets: [a], movements: [recent] }, m).totalAt("2026-12-22")).toBe(0);
    const l = ledger({ assets: [a], movements: [recent, old] }, m);
    expect(l.totalAt("2026-12-22")).toBe(510);
    expect(l.totalAt("2026-12-24")).toBe(15 * 106);
  });

  it("convertit les dollars au taux du jour, et ne compte jamais un dollar pour un euro", () => {
    const a = asset({ instrument: "equity:AAPL" });
    const f = { assets: [a], movements: [buy(a, "2026-12-21", 900, 10)] };
    const s = series("equity:AAPL", [["2026-12-21", 110], ["2026-12-28", 120]], { currency: "USD" });
    const rates = [{ currency: "USD", points: [["2026-12-21", 1.1], ["2026-12-28", 1.2]] as [string, number][], from: "2026-12-21", fetchedAt: 0 }];
    expect(ledger(f, market({ series: [s], rates })).totalAt("2026-12-22")).toBeCloseTo(1000);
    expect(ledger(f, market({ series: [s], rates })).totalAt("2026-12-28")).toBeCloseTo(1000);
    expect(ledger(f, market({ series: [s] })).totalAt("2026-12-28")).toBe(900); // sans taux : prix payé
  });

  it("préfère le cours du jour à la clôture, mais pas un cours plus vieux qu'elle", () => {
    const a = asset();
    const f = { assets: [a], movements: [buy(a, "2026-12-21", 1000, 10)] };
    const s = [series(CW8, week)];
    expect(ledger(f, market({ series: s, quotes: [quote(CW8, 112, "2026-12-29")] })).totalAt("2026-12-29")).toBe(1120);
    expect(ledger(f, market({ series: s, quotes: [quote(CW8, 50, "2026-12-22")] })).totalAt("2026-12-29")).toBe(1100);
    expect(ledger(f, market({ series: s, quotes: [quote(CW8, 112, "2026-12-29")] })).totalAt("2026-12-23")).toBe(1040);
  });

  it("n'affiche jamais zéro quand une source tombe", () => {
    const a = asset();
    const l = ledger({ assets: [a], movements: [buy(a, "2026-12-21", 1000, 10)] }, market({ quotes: [quote(CW8, 0, "2026-12-29")] }));
    expect(l.totalAt("2026-12-29")).toBe(1000);
    expect(l.priceAt(a, "2026-12-29")?.source).toBe("Prix payé");
  });

  it("applique une division d'action aux achats d'avant", () => {
    const a = asset({ instrument: "equity:NVDA" });
    const s = series("equity:NVDA", [["2024-06-03", 100], ["2024-06-11", 120]], { splits: [["2024-06-10", 10]] });
    const l = ledger({ assets: [a], movements: [buy(a, "2024-06-03", 1000, 1), buy(a, "2024-06-11", 120, 1)] }, market({ series: [s] }), "2024-06-12");
    expect(l.quantityAt(a, "2024-06-12")).toBe(11);
    expect(l.totalAt("2024-06-03")).toBe(1000);
    expect(l.totalAt("2024-06-12")).toBe(1320);
  });
});

describe("ventes et revenus", () => {
  it("sort la part vendue au prix moyen payé", () => {
    const a = asset();
    const l = ledger({ assets: [a], movements: [buy(a, "2026-12-21", 1000, 10, { fees: 10 }), sell(a, "2026-12-24", 424, 4)] }, market({ series: [series(CW8, week)] }));
    const s = l.state(a);
    expect(s.quantity).toBe(6);
    expect(s.cost).toBeCloseTo(606);
    expect(s.realized).toBeCloseTo(424 - 404);
    expect(s.value).toBe(660);
  });

  it("garde l'égalité : gains du total = gains en cours + gains encaissés + revenus", () => {
    const a = asset();
    const h = manual();
    const l = ledger(
      { assets: [a, h], movements: [buy(a, "2026-01-05", 1000, 10, { fees: 5 }), sell(a, "2026-12-22", 510, 5, { fees: 2 }), income(a, "2026-12-23", 12), buy(h, "2026-02-01", 5000), sell(h, "2026-06-01", 2000)], estimates: [estimate(h, "2026-05-01", 5500), estimate(h, "2026-07-01", 3700)] },
      market({ series: [series(CW8, week)] }),
    );
    const parts = l.assets.map((x) => l.state(x)).reduce((t, s) => t + s.gain + s.realized + s.income, 0);
    expect(l.gainAt(l.today)).toBeCloseTo(parts, 6);
  });

  it("repère une vente plus grosse que ce qu'on possède à cette date", () => {
    const a = asset();
    expect(firstOversold([buy(a, "2026-01-01", 100, 10), sell(a, "2026-02-01", 100, 10)])).toBeNull();
    expect(firstOversold([buy(a, "2026-03-01", 100, 10), sell(a, "2026-02-01", 100, 10)])).toBe("2026-02-01");
    expect(firstOversold([buy(a, "2024-06-03", 1000, 1), sell(a, "2024-07-01", 900, 8)], [["2024-06-10", 10]])).toBeNull();
    expect(firstOversold([buy(a, "2026-01-01", 1, 0.1), buy(a, "2026-01-02", 1, 0.2), sell(a, "2026-02-01", 1, 0.3)])).toBeNull();
  });
});

describe("suivi à la main", () => {
  it("prend la dernière valeur donnée, plus les versements d'après", () => {
    const h = manual();
    const l = ledger({ assets: [h], movements: [buy(h, "2020-03-01", 180_000), buy(h, "2026-11-01", 5_000)], estimates: [estimate(h, "2026-01-01", 210_000)] });
    expect(l.totalAt("2020-03-01")).toBe(180_000);
    expect(l.totalAt("2026-01-01")).toBe(210_000);
    expect(l.totalAt("2026-12-01")).toBe(215_000);
    expect(l.state(h).gain).toBe(30_000);
  });

  it("étale le gain entre deux valeurs connues, sans marche d'escalier", () => {
    const h = manual();
    const l = ledger({ assets: [h], movements: [buy(h, "2026-12-01", 1000), buy(h, "2026-12-11", 500)], estimates: [estimate(h, "2026-12-21", 1700)] });
    expect(["2026-11-30", "2026-12-01", "2026-12-06", "2026-12-11", "2026-12-21", "2026-12-28"].map((d) => Math.round(l.totalAt(d)))).toEqual([0, 1000, 1050, 1600, 1700, 1700]);
  });

  it("vide l'actif quand il est vendu en entier, même au-dessus de sa valeur", () => {
    const h = manual();
    const l = ledger({ assets: [h], movements: [buy(h, "2020-03-01", 100), sell(h, "2026-12-01", 150)], estimates: [estimate(h, "2026-12-01", 0)] });
    expect(l.state(h)).toMatchObject({ value: 0, cost: 0, realized: 50 });
    expect(l.holdings()).toHaveLength(0);
  });
});

describe("prix d'achat inconnu", () => {
  it("compte l'actif coté au cours de son premier jour, sans toucher aux achats suivants", () => {
    const a = asset({ costUnknown: true });
    const l = ledger({ assets: [a], movements: [buy(a, "2026-12-21", 1, 10), buy(a, "2026-12-23", 208, 2)] }, market({ series: [series(CW8, week)] }));
    expect(l.investedAt("2026-12-22")).toBe(1000);
    expect(l.investedAt("2026-12-24")).toBe(1208);
    expect(l.gainAt("2026-12-21")).toBe(0);
    expect(l.only(() => true).investedAt("2026-12-24")).toBe(1208);
  });
});

describe("un seul pilier", () => {
  it("garde ses comptes à lui, et les piliers réunis font le total", () => {
    const [a, h] = [asset(), manual()];
    const l = ledger({ assets: [a, h], movements: [buy(a, "2026-12-21", 1000, 10), sell(a, "2026-12-23", 208, 2), buy(h, "2026-12-22", 5000), income(h, "2026-12-24", 40)], estimates: [estimate(h, "2026-12-28", 5200)] }, market({ series: [series(CW8, week)] }));
    const [stocks, homes] = [l.only((x) => x.pillar === "stocks"), l.only((x) => x.pillar === "realEstate")];
    expect([stocks.totalAt(l.today), stocks.investedAt(l.today), stocks.gainAt(l.today)]).toEqual([880, 792, 88]);
    expect([homes.totalAt(l.today), homes.gainAt(l.today), homes.firstDate]).toEqual([5200, 240, "2026-12-22"]);
    expect(stocks.gainAt(l.today) + homes.gainAt(l.today)).toBe(l.gainAt(l.today));
    expect(l.only((x) => x.pillar === "crypto").movements).toHaveLength(0);
  });
});

describe("mois et courbe", () => {
  it("sépare ce qui est versé de ce qui est gagné", () => {
    const a = asset();
    const s = series(CW8, [["2026-10-01", 100], ["2026-10-30", 110], ["2026-11-30", 99], ["2026-12-28", 120]]);
    const l = ledger({ assets: [a], movements: [buy(a, "2026-10-01", 1000, 10), buy(a, "2026-11-30", 990, 10)] }, market({ series: [s] }));
    expect(l.months().map((m) => [m.month, m.net, Math.round(m.gain)])).toEqual([["2026-10", 1000, 100], ["2026-11", 990, -110], ["2026-12", 0, 420]]);
  });

  it("finit toujours aujourd'hui, avec un nombre de points raisonnable", () => {
    const a = asset();
    const c = ledger({ assets: [a], movements: [buy(a, "2016-01-01", 1000, 10)] }, market({ series: [series(CW8, week)] })).curve("2016-01-01");
    expect(c.length).toBeLessThanOrEqual(241);
    expect(c.at(-1)).toMatchObject({ date: "2026-12-29", value: 1100 });
  });
});

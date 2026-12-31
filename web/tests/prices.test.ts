import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PriceHistory, PriceQuote, PriceRecent, RateHistory, SearchResult } from "@shared/api";
import fixtures from "./fixtures/sources.json";
import { key, startServer } from "./server.helpers";

/* Les réponses viennent des vraies sources, relevées le 29 décembre 2026 puis raccourcies */
type Route = [match: string, answer: unknown];
let s: Awaited<ReturnType<typeof startServer>>;
let me: ReturnType<typeof s.browser>;
let calls: string[] = [];
const online = (...routes: Route[]) => {
  calls = [];
  vi.stubGlobal("fetch", async (url: string) => {
    calls.push(url);
    const hit = routes.find(([m]) => url.includes(m));
    if (!hit) return new Response("non", { status: 404 });
    return hit[1] === "panne" ? Promise.reject(new Error("réseau")) : Response.json(hit[1]);
  });
};
beforeAll(async () => {
  s = await startServer();
  me = s.browser();
  await me.post("/account", { pseudo: "Alice", key: key(1), code: "PREMIER-CODE" });
});
beforeEach(() => s.DB.prepare("DELETE FROM price_cache").run().then(() => {}));
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
afterAll(() => s.stop());

const CW8 = "equity:CW8.PA:LU1681043599";
const quotes = async (...instruments: string[]) => (await me.post<PriceQuote[]>("/prices/quotes", { instruments })).body;
const history = (instrument: string, from = "2020-08-31") => me.post<PriceHistory>("/prices/history", { instrument, from });
const pence = { chart: { result: [{ meta: { currency: "GBp", regularMarketPrice: 9050, regularMarketTime: 1798562114 } }] } };

describe("cours du jour", () => {
  it("vient de Yahoo d'abord", async () => {
    online(["CW8.PA", fixtures.yahooQuote]);
    expect(await quotes(CW8)).toEqual([{ instrument: CW8, price: 719.96, currency: "EUR", at: 1798562114000, source: "Yahoo" }]);
  });
  it("passe à justETF, puis à Lang & Schwarz, quand Yahoo se tait", async () => {
    online(["yahoo", "panne"], ["justetf", fixtures.etfQuote]);
    expect((await quotes(CW8))[0]).toMatchObject({ price: 720.18, source: "justETF" });
    await s.DB.prepare("DELETE FROM price_cache").run();
    online(["instrument/search", fixtures.lsSearch], ["dataForInstrument", fixtures.lsChart]);
    expect((await quotes(CW8))[0]).toMatchObject({ price: 720.78, source: "Lang & Schwarz", currency: "EUR" });
  });
  it("donne l'or au gramme, dans sa devise", async () => {
    online(["GC%3DF", { chart: { result: [{ meta: { currency: "USD", regularMarketPrice: 3110.34768, regularMarketTime: 1798562114 }, timestamp: [1798416000], indicators: { quote: [{ close: [3421.382448] }] } }] } }]);
    expect(await quotes("metal:XAU")).toMatchObject([{ instrument: "metal:XAU", price: 100, currency: "USD", source: "Yahoo" }]);
    expect((await history("metal:XAU", "2026-01-01")).body).toMatchObject({ currency: "USD", points: [["2026-12-28", 110]] });
  });
  it("compte les pence comme des livres", async () => {
    online(["VOD.L", pence]);
    expect((await quotes("equity:VOD.L"))[0]).toMatchObject({ price: 90.5, currency: "GBP" });
  });
  it("trouve une crypto en euros, sinon par le dollar", async () => {
    online(["BTCEUR", fixtures.ticker]);
    expect((await quotes("crypto:BTC"))[0]).toMatchObject({ price: 45352.89, currency: "EUR", source: "Binance" });
    online(["symbol=XYZUSDT", { price: "2.2" }], ["EURUSDT", { price: "1.1" }]);
    expect((await quotes("crypto:XYZ"))[0]!.price).toBeCloseTo(2);
    online(["Ticker?pair=VSNEUR", { error: [], result: { VSNEUR: { c: ["0.03523", "624.4"] } } }]);
    expect((await quotes("crypto:VSN"))[0]).toMatchObject({ price: 0.03523, currency: "EUR", source: "Kraken" });
    online(["OHLC?pair=VSNEUR", { error: [], result: { VSNEUR: [[1798416000, "0.034", "0.036", "0.033", "0.035", "0.035", "9", 3]], last: 1798416000 } }]);
    expect((await history("crypto:VSN", "2026-01-01")).body).toMatchObject({ currency: "EUR", source: "Kraken", points: [["2026-12-28", 0.035]] });
    online(["bitpanda", { BEST: { EUR: "0.5259" } }]);
    expect((await quotes("crypto:BEST"))[0]).toMatchObject({ price: 0.5259, source: "BitPanda" });
  });
  it("n'interroge la source qu'une fois par quart d'heure, même à plusieurs", async () => {
    online(["CW8.PA", fixtures.yahooQuote]);
    const other = s.browser("2.2");
    await other.post("/account", { pseudo: "Bob", key: key(1), code: "PREMIER-CODE" });
    await quotes(CW8);
    await other.post("/prices/quotes", { instruments: [CW8] });
    expect(calls).toHaveLength(1);
  });
  it("rend le dernier cours connu quand tout est en panne, et rien s'il n'y en a jamais eu", async () => {
    online(["CW8.PA", fixtures.yahooQuote]);
    await quotes(CW8);
    await s.DB.prepare("UPDATE price_cache SET fetched_at = 1").run();
    online();
    expect((await quotes(CW8, "equity:RIEN.PA"))).toMatchObject([{ instrument: CW8, price: 719.96, at: 1798562114000 }]);
  });
  it("refuse un instrument mal écrit", async () => {
    online();
    for (const bad of ["equity:../../etc", "http://x", "crypto:BTC:LU1681043599", "equity:A B", "metal:XAG", "metal:XAU:LU1681043599"]) expect((await me.post("/prices/quotes", { instruments: [bad] })).status).toBe(400);
    expect(calls).toEqual([]);
  });
  it("ne note jamais qui a demandé quoi", async () => {
    online(["CW8.PA", fixtures.yahooQuote]);
    await quotes(CW8);
    const cols = (await s.DB.prepare("SELECT * FROM price_cache").all()).results;
    expect(Object.keys(cols[0]!)).toEqual(["key", "body", "fetched_at"]);
  });
});

describe("historique", () => {
  it("donne les clôtures par jour et les divisions d'actions", async () => {
    online(["AAPL", fixtures.yahooSplit]);
    const h = (await history("equity:AAPL")).body;
    expect(h.currency).toBe("USD");
    expect(h.splits).toEqual([["2020-08-31", 4]]);
    expect(h.points[0]![0]).toBe("2020-08-27");
    expect(h.points.every(([, v]) => v > 100 && v < 140)).toBe(true);
    expect(calls[0]).toContain("period1=1577232000");
  });
  it("prend justETF ou Lang & Schwarz en secours, au bon jour", async () => {
    online(["performance-chart", fixtures.etfHistory]);
    expect((await history(CW8, "2025-12-01")).body).toMatchObject({ source: "justETF", points: [["2025-12-01", 603.59], ["2025-12-02", 605.85], ["2025-12-03", 605.3], ["2025-12-04", 606.9]] });
    await s.DB.prepare("DELETE FROM price_cache").run();
    online(["instrument/search", fixtures.lsSearch], ["dataForInstrument", fixtures.lsChart]);
    const h = (await history(CW8, "2026-01-01")).body;
    expect(h.source).toBe("Lang & Schwarz");
    expect(h.points.at(-1)).toEqual(["2026-12-29", 720.78]);
  });
  it("suit une crypto page par page", async () => {
    const day = 86_400_000;
    const start = Date.parse("2022-01-01");
    vi.stubGlobal("fetch", async (url: string) => {
      const from = Number(new URL(url).searchParams.get("startTime"));
      return Response.json(Array.from({ length: from === start ? 1000 : 5 }, (_, i) => [from + i * day, "1", "1", "1", String(i + 1)]));
    });
    const h = (await history("crypto:BTC", "2022-03-04")).body;
    expect(h).toMatchObject({ currency: "USD", source: "Binance" });
    expect(h.points).toHaveLength(1005);
    expect(h.points[1000]![0]).toBe("2024-09-27");
  });
  it("dit clairement qu'aucune source ne répond", async () => {
    online();
    expect((await history("equity:RIEN.PA")).status).toBe(502);
  });
});

describe("cours au quart d'heure", () => {
  const recent = async (instrument: string) => me.post<PriceRecent>("/prices/recent", { instrument });
  const start = Math.floor(Date.now() / 900_000) * 900_000 - 3 * 900_000;
  const quarter = (i: number): number => start + i * 900_000;
  const candles = (...closes: string[]) => closes.map((c, i) => [quarter(i), "0", "0", "0", c]);
  it("vient de Yahoo, sans les trous ni les points trop vieux", async () => {
    const old = start / 1000 - 9 * 86_400;
    online(["CW8.PA", { chart: { result: [{ meta: { currency: "EUR" }, timestamp: [old, quarter(0) / 1000, quarter(1) / 1000, quarter(2) / 1000], indicators: { quote: [{ close: [700, 710, null, 712] }] } }] } }]);
    expect((await recent(CW8)).body).toEqual({ instrument: CW8, currency: "EUR", source: "Yahoo", points: [[quarter(0), 710], [quarter(2), 712]] });
    expect(calls[0]).toContain("interval=15m");
  });
  it("prend la journée de Lang & Schwarz quand Yahoo se tait", async () => {
    online(["instrument/search", fixtures.lsSearch], ["dataForInstrument", { series: { intraday: { data: [[quarter(0), 720.5]] } } }]);
    expect((await recent(CW8)).body).toMatchObject({ source: "Lang & Schwarz", points: [[quarter(0), 720.5]] });
  });
  it("donne toujours une crypto en euros", async () => {
    online(["BTCEUR", candles("48000", "48100")]);
    expect((await recent("crypto:BTC")).body).toMatchObject({ currency: "EUR", points: [[quarter(0), 48000], [quarter(1), 48100]] });
    online(["symbol=XYZUSDT", candles("2.2", "2.4", "2.6")], ["EURUSDT", candles("1.1", "1.2")]);
    expect((await recent("crypto:XYZ")).body).toMatchObject({ currency: "EUR", points: [[quarter(0), 2], [quarter(1), 2]] });
    online(["OHLC?pair=VSNEUR&interval=15", { result: { VSNEUR: [[quarter(0) / 1000, "0", "0", "0", "0.035"]], last: 1 } }]);
    expect((await recent("crypto:VSN")).body).toMatchObject({ source: "Kraken", points: [[quarter(0), 0.035]] });
  });
  it("dit clairement qu'aucune source ne répond, et refuse un instrument mal écrit", async () => {
    online();
    expect((await recent("equity:RIEN.PA")).status).toBe(502);
    expect((await recent("equity:../../etc")).status).toBe(400);
  });
});

it("les taux de change viennent de la BCE", async () => {
  online(["frankfurter", fixtures.rates]);
  expect((await me.post<RateHistory>("/prices/rates", { currency: "USD", from: "2026-12-10" })).body.points[0]).toEqual(["2026-12-01", 1.0907]);
});

describe("recherche", () => {
  const search = async (q: string) => (await me.post<SearchResult[]>("/prices/search", { q })).body;
  it("par ISIN, garde l'ISIN pour les sources de secours", async () => {
    online(["finance/search", fixtures.yahooIsin]);
    expect(await search("lu1681043599")).toMatchObject([{ instrument: CW8, kind: "fund", place: "Paris" }]);
  });
  it("trouve le Bitcoin même sans Yahoo, et une seule fois avec", async () => {
    online();
    expect(await search("bitcoin")).toMatchObject([{ instrument: "crypto:BTC" }, { instrument: "crypto:BCH" }]);
    await s.DB.prepare("DELETE FROM price_cache").run();
    online(["finance/search", fixtures.yahooBitcoin]);
    expect((await search("bitcoin")).filter((r) => r.instrument === "crypto:BTC")).toHaveLength(1);
  });
});

import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { PRIVATE_IDS } from "@shared/achievements";
import { progressSchema } from "@shared/api";
import { readBackup, writeBackup, writeCsv } from "@/data/backup";
import { addTrades, fetchTrades, type Trade } from "@/data/bitpanda";
import { deriveKey } from "@/data/key";
import { isPriced, merge, needs, refresh } from "@/data/prices";
import { bothOf, publicProgress, settle, welcomeBack } from "@/data/progress";
import { AVATAR } from "@/engine/visages";
import { emptyFacts, emptyMarket, emptyMeta, Vault } from "@/data/vault";
import { emptyProgress, type Facts } from "@/domain/types";
import { asset, buy, estimate, facts, income, ledger, manual, market, quote, sell, series } from "./helpers";

const CW8 = "equity:CW8.PA";
const today = "2026-12-29";
const sample = (): Facts => {
  const [a, h] = [asset({ name: "ETF Monde" }), manual({ name: "Studio ; Lyon" })];
  return facts({ assets: [a, h], movements: [buy(a, "2026-01-05", 1000.5, 2, { fees: 1.99 }), income(h, "2026-02-01", 500), buy(h, "2025-06-01", 90_000)], estimates: [estimate(h, "2026-06-01", 95_000)], decisions: [{ id: "d", date: "2026-01-01", text: "Tenir", verdict: -1 }] });
};

describe("le coffre", () => {
  it("rend exactement ce qu'on lui confie, et n'écrit que les différences", async () => {
    const v = new Vault("a");
    const one = sample();
    await v.save(emptyFacts(), one);
    const back = (await v.load()).facts;
    const byId = (l: { id: string }[]) => [...l].sort((x, y) => (x.id < y.id ? -1 : 1));
    for (const k of ["assets", "movements", "estimates", "decisions"] as const) expect(byId(back[k])).toEqual(byId(one[k]));
    const put = vi.spyOn(v.movements, "bulkPut");
    const two = { ...one, movements: [{ ...one.movements[0]!, amount: 7 }, one.movements[1]!] };
    await v.save(one, two);
    expect(put.mock.calls[0]![0]).toHaveLength(1);
    expect(byId((await v.load()).facts.movements)).toEqual(byId(two.movements));
  });
  it("sépare les comptes d'un même appareil", async () => {
    await new Vault("b").save(emptyFacts(), sample());
    expect((await new Vault("c").load()).facts.assets).toEqual([]);
  });
  it("s'efface entièrement", async () => {
    const v = new Vault("d");
    await v.save(emptyFacts(), sample());
    await v.delete();
    expect((await new Vault("d").load()).facts.assets).toEqual([]);
  });
});

describe("sauvegarde", () => {
  it("se relit à l'identique", () => {
    const f = sample();
    expect(readBackup(writeBackup(f))!.facts).toEqual(f);
  });
  it("relit un fichier d'avant les personnages", () => {
    const old = JSON.parse(writeBackup(sample()));
    for (const k of ["name", "avatar", "outfits", "flags", "cheered", "aside", "shares"]) delete old.facts.progress[k];
    expect(readBackup(JSON.stringify(old))!.facts.progress).toEqual(emptyProgress());
  });
  it("garde le personnage de l'appareil et sa case décochée", () => {
    const here = { ...emptyProgress(), name: "Léo", avatar: { ...AVATAR }, flags: 3, shares: false };
    expect(bothOf({ ...emptyProgress(), flags: 5 }, here)).toMatchObject({ name: "Léo", avatar: AVATAR, flags: 5, shares: false });
  });
  it("refuse un fichier étranger, abîmé ou incohérent", () => {
    const good = JSON.parse(writeBackup(sample()));
    const bad = (change: (b: typeof good) => void) => { const b = structuredClone(good); change(b); return readBackup(JSON.stringify(b)); };
    expect(readBackup("bonjour")).toBeNull();
    expect(readBackup("{}")).toBeNull();
    expect(bad((b) => { b.facts.movements[0].assetId = "inconnu"; })).toBeNull();
    expect(bad((b) => { b.facts.movements[0].amount = -5; })).toBeNull();
    expect(bad((b) => { b.facts.movements[0].date = "2026-02-30"; })).toBeNull();
    expect(bad((b) => { b.facts.assets[0].instrument = "../etc"; })).toBeNull();
    expect(bad((b) => { delete b.facts.assets[0].instrument; })).toBeNull();
  });
  it("donne un tableau qu'Excel lit en français, sans formule cachée", () => {
    const f = sample();
    f.assets[0] = { ...f.assets[0]!, name: "=HYPERLINK(1)" };
    const csv = writeCsv(f, ledger(f).holdings());
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain("05/01/2026;Achat;'=HYPERLINK(1);Actions;2;1000,5;1,99");
    expect(csv).toContain('"Studio ; Lyon"');
  });
});

describe("cours", () => {
  const api = (o: { quotes?: unknown; history?: unknown; rates?: unknown }) => ({ quotes: vi.fn(async () => o.quotes ?? []), history: vi.fn(async () => o.history), rates: vi.fn(async () => o.rates) }) as never;
  const a = asset();
  const f = facts({ assets: [a, manual(), asset({ instrument: "equity:JAMAIS.PA" })], movements: [buy(a, "2026-03-02", 100, 1), buy(a, "2025-05-02", 100, 1)] });
  it("ne demande que les actifs cotés et achetés, depuis le premier achat", () => expect([...needs(f)]).toEqual([[CW8, "2025-05-02"]]));
  it("va chercher courbe, cours et taux, puis s'arrête là", async () => {
    const now = Date.parse(`${today}T12:00:00Z`);
    const fake = { quotes: vi.fn(async () => [quote(CW8, 10, today, "USD")]), history: vi.fn(async () => ({ instrument: CW8, currency: "USD", source: "Yahoo", points: [["2025-01-02", 9]], splits: [["2025-02-01", 2]] })), rates: vi.fn(async () => ({ currency: "USD", points: [["2025-01-02", 1.1]] })) };
    const m = merge(emptyMarket(), await refresh(f, emptyMarket(), fake as never, now));
    expect(fake.rates).toHaveBeenCalledWith("USD", "2025-04-25");
    expect(isPriced(f, m, new Set())).toBe(true);
    await refresh(f, m, fake as never, now + 60_000);
    expect([fake.quotes, fake.history, fake.rates].map((x) => x.mock.calls.length)).toEqual([1, 1, 1]);
  });
  it("garde les divisions d'actions quand une source de secours les ignore", async () => {
    const known = market({ series: [series(CW8, [["2025-01-02", 9]], { splits: [["2025-02-01", 2]], from: "2025-05-02" })] });
    const r = await refresh(f, known, api({ history: { currency: "EUR", source: "justETF", points: [["2025-01-02", 9]], splits: [] } }), Date.now());
    expect(r.series[0]!.splits).toEqual([["2025-02-01", 2]]);
  });
  it("sans réseau, garde ce qu'il a et réessaiera ; sans source, le dit", async () => {
    const down = (status: number) => ({ quotes: async () => { throw { status }; }, history: async () => { throw { status }; }, rates: async () => { throw { status }; } }) as never;
    expect(await refresh(f, emptyMarket(), down(0))).toMatchObject({ offline: true, missing: [], series: [] });
    expect(await refresh(f, emptyMarket(), down(502))).toMatchObject({ offline: false, missing: [CW8] });
  });
});

describe("ce qui est gagné", () => {
  const h = manual();
  const rich = facts({ assets: [h], movements: [buy(h, "2026-12-01", 300_000)] });
  it("ne donne aucun succès de valeur tant que les cours manquent", () => {
    const a = asset();
    const f = facts({ assets: [a], movements: [buy(a, "2026-12-01", 300_000, 1)] });
    expect(settle(f, emptyMarket(), emptyMeta(), today, false).won).not.toContain("etoile");
    expect(settle(f, emptyMarket(), emptyMeta(), today, true).won).toContain("etoile");
  });
  it("n'envoie jamais un succès lié à un montant, ni aucun nombre qui en dépend", () => {
    const send = (f: Facts) => { const r = settle(f, emptyMarket(), emptyMeta(), today, true); return publicProgress(r.facts, r.view); };
    const sent = send(rich);
    expect(sent.achievements.filter((id) => (PRIVATE_IDS as readonly string[]).includes(id))).toEqual([]);
    const poor = facts({ assets: [h], movements: [buy(h, "2026-12-01", 3)] });
    expect(sent).toEqual(send(poor));
    expect(progressSchema.safeParse(sent).success).toBe(true);
    expect(Object.keys(sent)).toEqual(["level", "points", "achievements"]);
  });
  const drawn = (f: Facts, o: Partial<Facts["progress"]> = {}): Facts => ({ ...f, progress: { ...f.progress, name: "Léo", avatar: { ...AVATAR }, worn: ["borne", "pas", "maison"], ...o } });
  const look = (f: Facts) => { const r = settle(f, emptyMarket(), emptyMeta(), today, true); return publicProgress(r.facts, r.view); };
  it("montre aux amis le personnage, le rang du drapeau et les trophées, jamais le montant", () => {
    const sent = look(drawn(rich));
    expect(sent.look).toMatchObject({ name: "Léo", worn: ["borne", "maison", "pas"], flags: 11 });
    expect(sent.look!.trophies).toContain("etoile");
    expect(progressSchema.safeParse(sent).success).toBe(true);
    expect(JSON.stringify(sent)).not.toMatch(/300000|300 000/);
  });
  it("case décochée, rien de ce qui trahit un montant ne part, pas même un objet porté", () => {
    const sent = look(drawn(rich, { shares: false }));
    expect(sent.look).toEqual({ name: "Léo", avatar: AVATAR, worn: ["maison", "pas"], flags: null, trophies: [] });
    expect(JSON.stringify(sent)).toBe(JSON.stringify(look(drawn(facts({ assets: [h], movements: [buy(h, "2026-12-01", 3)] }), { shares: false }))));
  });
  it("sur un nouvel appareil, on retrouve aussi son personnage", () => {
    const back = welcomeBack(facts(), emptyMeta(), look(drawn(rich)), today).facts;
    expect(back.progress).toMatchObject({ name: "Léo", avatar: AVATAR, flags: 11, cheered: 11, shares: true });
    expect(back.progress.unlocked).toHaveProperty("etoile");
    expect(settle(back, emptyMarket(), emptyMeta(), today, true).facts.progress.flags).toBe(11);
    const mine = drawn(facts(), { name: "Moi" });
    expect(welcomeBack(mine, emptyMeta(), look(drawn(rich)), today).facts.progress.name).toBe("Moi");
  });
  it("ne réécrit rien quand rien n'a changé", () => {
    const one = settle(rich, emptyMarket(), emptyMeta(), today, true);
    const two = settle(one.facts, emptyMarket(), one.meta, today, true);
    expect([two.facts === one.facts, two.meta === one.meta, two.won]).toEqual([true, true, []]);
  });
  it("un niveau ne redescend pas, même après une suppression", () => {
    const one = settle(rich, emptyMarket(), emptyMeta(), today, true);
    const two = settle({ ...one.facts, assets: [], movements: [] }, emptyMarket(), one.meta, today, true);
    expect(two.view.points).toBe(one.view.points);
  });
  it("sur un nouvel appareil, on retrouve niveau et succès", () => {
    const back = welcomeBack(facts(), emptyMeta(), { level: 6, points: 1200, achievements: ["pas", "avion"] }, today);
    expect(back.facts.progress.unlocked).toEqual({ pas: today, avion: today });
    expect(settle(back.facts, emptyMarket(), back.meta, today, true).view.points).toBe(1200);
    expect(back.facts.progress.worn).toEqual(emptyProgress().worn);
  });
});

describe("import BitPanda", () => {
  const coins = new Map([["1", { symbol: "BTC", name: "Bitcoin" }]]);
  const trade = (id: string, o: Trade["attributes"] = {}): Trade => ({ id, attributes: { status: "finished", type: "buy", cryptocoin_id: "1", amount_fiat: "110", amount_cryptocoin: "0.002", fiat_to_eur_rate: "0.5", time: { date_iso8601: "2026-03-04T12:00:00+01:00" }, ...o } });
  it("range achats et ventes, convertis en euros", () => {
    const r = addTrades(facts(), [trade("a"), trade("b", { type: "sell", amount_cryptocoin: "0.001" })], coins, today);
    expect(r).toMatchObject({ added: 2, known: 0, skipped: 0 });
    expect(r.facts.assets).toMatchObject([{ instrument: "crypto:BTC", pillar: "crypto" }]);
    expect(r.facts.movements.map((m) => [m.type, m.date, m.quantity, m.amount])).toEqual([["buy", "2026-03-04", 0.002, 55], ["sell", "2026-03-04", 0.001, 55]]);
  });
  it("ne demande que les ordres avec la clé, et le nom des cryptos sans elle", async () => {
    const asked: [string, boolean][] = [];
    vi.stubGlobal("fetch", async (url: string, o: RequestInit) => {
      asked.push([url, "X-Api-Key" in (o.headers ?? {})]);
      if (url.endsWith("/v3/currencies")) return Response.json({ data: { attributes: { cryptocoins: [{ id: "1", attributes: { symbol: "BTC", name: "Bitcoin" } }], stocks: [{ id: "75", attributes: { symbol: "AAPL", name: "Apple" } }] } } });
      return url.includes("cursor=") ? Response.json({ data: [trade("b")], meta: {} }) : Response.json({ data: [trade("a")], meta: { next_cursor: "suite" } });
    });
    const { trades, coins: found } = await fetchTrades("cle-inventee");
    expect(trades.map((t) => t.id)).toEqual(["a", "b"]);
    expect([...found]).toEqual([["1", { symbol: "BTC", name: "Bitcoin" }]]);
    expect(asked).toEqual([["https://api.bitpanda.com/v1/trades?page_size=100", true], ["https://api.bitpanda.com/v1/trades?page_size=100&cursor=suite", true], ["https://api.bitpanda.com/v3/currencies", false]]);
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 401 }));
    await expect(fetchTrades("mauvaise")).rejects.toThrow("Trading (Lecture)");
    vi.unstubAllGlobals();
  });
  it("relancé, ne double rien", () => {
    const one = addTrades(facts(), [trade("a")], coins, today);
    expect(addTrades(one.facts, [trade("a"), trade("a"), trade("b")], coins, today)).toMatchObject({ added: 1, known: 2 });
  });
  it("laisse de côté ce qu'il ne comprend pas, et le compte", () => {
    const r = addTrades(facts(), [trade("a", { status: "pending" }), trade("b", { cryptocoin_id: "9" }), trade("c", { amount_fiat: "0" }), trade("d", { time: {} })], coins, today);
    expect(r).toMatchObject({ added: 0, skipped: 4 });
    expect(r.facts.assets).toEqual([]);
  });
  it("complète un actif déjà saisi à la main", () => {
    const btc = asset({ pillar: "crypto", kind: "crypto", instrument: "crypto:BTC" });
    expect(addTrades(facts({ assets: [btc] }), [trade("a")], coins, today).facts.movements[0]!.assetId).toBe(btc.id);
  });
});

it("la clé dépend du pseudo et du mot de passe, pas des majuscules du pseudo", async () => {
  const [a, b, c, d] = await Promise.all([deriveKey("Alice", "secret-long"), deriveKey(" alice ", "secret-long"), deriveKey("Bob", "secret-long"), deriveKey("Alice", "Secret-long")]);
  expect(a).toMatch(/^[0-9a-f]{64}$/);
  expect(b).toBe(a);
  expect(new Set([a, c, d]).size).toBe(3);
});
void sell;

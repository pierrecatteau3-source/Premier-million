import { describe, expect, it } from "vitest";
import { finished, keepMark, monthPlan, questsOf } from "@/domain/quests";
import { emptyProgress, type Facts } from "@/domain/types";
import { asset, buy, facts, ledger, manual, profile, sell } from "./helpers";

/* Mardi 29 décembre 2026 */
const run = (f: Partial<Facts>, today = "2026-12-29") => {
  const [full, book] = [facts(f), ledger(f, undefined, today)];
  const quests = questsOf(full, book, monthPlan(full, book));
  return { ...quests, done: finished(full, book, quests, true), unpriced: finished(full, book, quests, false) };
};
const note = (date: string) => [{ id: "d", date, text: "Je vends pour le toit", verdict: -1 as const }];
const coin = asset({ name: "Bitcoin", pillar: "crypto", kind: "crypto", instrument: "crypto:BTC" });
const fund = asset({ name: "ETF Monde" });
const flat = manual();
const aims = profile({ targetsChosen: true, targets: [45, 15, 30, 10], monthlySaving: 600, createdAt: "2026-01-01" });

describe("La quête de la semaine", () => {
  const sold = (date: string) => ({ assets: [coin], movements: [buy(coin, "2026-01-02", 1_000, 1), sell(coin, date, 300, 0.3)] });
  it("n'existe pas sans vente cette semaine", () => {
    expect(run({}).week).toEqual([]);
    expect(run(sold("2026-12-27")).week).toEqual([]);
  });
  it("demande pourquoi on a vendu, et se coche avec une note", () => {
    expect(run(sold("2026-12-28")).week).toMatchObject([{ id: "2026-12-28:pourquoi", text: "Tu as vendu Bitcoin lundi, note pourquoi", done: false }]);
    expect(run({ ...sold("2026-12-28"), decisions: note("2026-12-27") }).week[0]!.done).toBe(false);
    expect(run({ ...sold("2026-12-28"), decisions: note("2026-12-29") }).done).toContain("2026-12-28:pourquoi");
  });
});

describe("Les quêtes du mois", () => {
  it("ne demandent rien quand le portefeuille est vide, ou sans répartition choisie", () => {
    expect(run({ profile: aims }).month).toEqual([]);
    expect(run({ assets: [fund], movements: [buy(fund, "2026-01-02", 1_000, 10)] }).month).toEqual([]);
  });
  it("visent le pilier le plus en retard, et se cochent une fois la part du mois versée", () => {
    const start = [buy(fund, "2026-01-02", 9_000, 90), buy(flat, "2026-01-02", 1_000)];
    const before = run({ assets: [fund, flat, coin], movements: start, profile: aims });
    expect(before.month).toHaveLength(1);
    expect(before.month[0]).toMatchObject({ id: "2026-12:realEstate", done: false });
    expect(before.month[0]!.text).toBe("Fais ton versement du mois dans l'immobilier");
    expect(run({ assets: [fund, flat, coin], movements: [...start, buy(flat, "2026-12-10", 600)], profile: aims }).done).toEqual(["2026-12:realEstate"]);
  });
  const heavy = [buy(fund, "2026-01-02", 6_000, 60), buy(coin, "2026-01-02", 4_000, 1)];
  const quest = (movements: Facts["movements"], today?: string) => run({ assets: [fund, coin], movements, profile: aims }, today);
  const lighten = (r: ReturnType<typeof run>) => r.month.find((q) => q.id.endsWith(":alleger"));
  it("disent quand une crypto pèse trop lourd, jamais quand c'est un fonds", () => {
    expect(lighten(quest(heavy))).toMatchObject({ text: "Bitcoin pèse trop lourd, n'en rachète pas ce mois-ci", done: false });
    expect(lighten(run({ assets: [fund], movements: [buy(fund, "2026-01-02", 6_000, 60)], profile: aims }))).toBeUndefined();
  });
  it("se cochent quand il est allégé, ou quand le mois finit sans rachat", () => {
    expect(lighten(quest([...heavy, sell(coin, "2026-12-05", 3_200, 0.8)]))!.done).toBe(true);
    expect(quest(heavy, "2027-01-02").done).toContain("2026-12:alleger");
    expect(quest([...heavy, buy(coin, "2026-12-05", 400, 0.1)], "2027-01-02").done).not.toContain("2026-12:alleger");
  });
  it("attendent les cours", () => expect(quest(heavy, "2027-01-02").unpriced).toEqual([]));
  it("ne sont jamais plus de deux, et ne comptent qu'une fois", () => {
    const r = quest(heavy);
    expect(r.month.length).toBeLessThanOrEqual(2);
    const id = "2026-12:alleger";
    expect(run({ assets: [fund, coin], movements: [...heavy, sell(coin, "2026-12-05", 3_200, 0.8)], profile: aims, progress: { ...emptyProgress(), quests: { [id]: "2026-12-05" } } }).done).not.toContain(id);
  });
});

describe("Les quêtes suivent le chapitre", () => {
  const today = "2026-12-29";
  const owned = { assets: [fund], movements: [buy(fund, "2026-01-02", 30_000, 300)] };
  const at = (flags: number, o: Partial<Facts["progress"]> = {}) => ({ ...emptyProgress(), flags, ...o });
  const ids = (f: Partial<Facts>) => run({ ...owned, ...f }).month.map((q) => q.id.split(":")[1]);
  /** Ce qui se coche en passant d'un état à l'autre. */
  const step = (from: Partial<Facts>, to: Partial<Facts>) => {
    const [before, after] = [facts({ ...owned, ...from }), facts({ ...owned, ...to })];
    const book = ledger(after, undefined, today);
    return finished(after, book, questsOf(after, book, monthPlan(after, book)), true, before);
  };
  const poor = profile({ monthlyExpenses: 1_000, emergencyFund: 400, monthlySaving: 500 });

  it("au premier : un mois de côté, puis trois, et verser ce qui était prévu", () => {
    expect(ids({ profile: poor })).toEqual(["coussin1"]);
    expect(ids({ profile: { ...poor, emergencyFund: 1_200 } })).toEqual(["coussin3", "verser"]);
    expect(run({ ...owned, movements: [...owned.movements, buy(fund, "2026-12-10", 500, 5)], profile: { ...poor, emergencyFund: 3_000 } }).done).toEqual(["2026-12:verser"]);
  });
  it("l'argent de côté se coche quand il passe le but, pas quand il y était déjà", () => {
    expect(step({ profile: poor }, { profile: { ...poor, emergencyFund: 1_000 } })).toContain("2026-12:coussin1");
    expect(step({ profile: poor }, { profile: { ...poor, emergencyFund: 900 } })).not.toContain("2026-12:coussin1");
    expect(step({ profile: { ...poor, monthlyExpenses: 0, emergencyFund: 5_000 } }, { profile: { ...poor, emergencyFund: 5_000 } })).toEqual([]);
    const noted = run({ ...owned, profile: { ...poor, emergencyFund: 1_000 }, progress: at(0, { quests: { "2026-12:coussin1": today } }) });
    expect(noted.month[0]).toMatchObject({ id: "2026-12:coussin1", done: true });
  });
  it("aux suivants : la répartition se relit une fois", () => {
    expect(ids({ profile: aims, progress: at(5) })[0]).toBe("repartition2");
    expect(ids({ profile: aims, progress: at(5, { quests: { "2026-11:repartition2": "2026-11-03" } }) })).not.toContain("repartition2");
    expect(run({ ...owned, profile: aims, progress: at(5, { marks: { [keepMark(2)]: today } }) }).done).toContain("2026-12:repartition2");
    expect(step({ profile: aims, progress: at(10) }, { profile: { ...aims, targets: [40, 5, 25, 30] }, progress: at(10) })).toContain("2026-12:repartition3");
    expect(step({ profile: aims, progress: at(10) }, { profile: { ...aims, monthlySaving: 700 }, progress: at(10) })).not.toContain("2026-12:repartition3");
  });
  it("une action seule pèse trop lourd de plus en plus tôt", () => {
    const share = asset({ name: "Air Liquide", kind: "stock" });
    const held = { assets: [fund, share], movements: [buy(fund, "2026-01-02", 8_500, 85), buy(share, "2026-01-02", 1_500, 10)] };
    const heavy = (flags: number) => run({ ...held, progress: at(flags) }).month.some((q) => q.id.endsWith(":alleger"));
    expect([0, 5, 10].map(heavy)).toEqual([false, false, true]);
  });
  it("la même quête ne dit pas la même chose", () => {
    const said = (flags: number, f: Partial<Facts>, end: string) => run({ ...f, progress: at(flags) }).month.find((q) => q.id.endsWith(end));
    const held = { assets: [fund, coin], movements: [buy(fund, "2026-01-02", 6_000, 60), buy(coin, "2026-01-02", 4_000, 1)], profile: { ...profile(), monthlyExpenses: 1_000, emergencyFund: 1_500 } };
    for (const end of [":coussin3", ":alleger"]) expect(said(0, held, end)?.why, end).not.toBe(said(5, held, end)?.why);
    expect(said(10, held, ":alleger")?.text).toBe("Allège Bitcoin, ou au moins n'en rachète pas");
  });
  it("renforcent le fonds d'abord au premier, le stable d'abord au dernier", () => {
    const first = (flags: number, movements: Facts["movements"]) => run({ assets: [fund, flat, coin], movements, profile: aims, progress: at(flags, { quests: { "2026-11:repartition2": "2026-11-03", "2026-11:repartition3": "2026-11-03" } }) }).month.find((q) => q.do === "add")?.id;
    const estate = [buy(flat, "2026-01-02", 10_000)];
    expect([0, 5, 10].map((flags) => first(flags, estate))).toEqual(["2026-12:stocks", "2026-12:stocks", "2026-12:stocks"]);
    const mixed = [buy(flat, "2026-01-02", 6_000), buy(fund, "2026-01-02", 7_500, 75)];
    expect([5, 10].map((flags) => first(flags, mixed))).toEqual(["2026-12:crypto", "2026-12:other"]);
  });
  it("restent deux au plus", () => expect(ids({ profile: { ...aims, monthlyExpenses: 2_000 }, progress: at(12) })).toHaveLength(2));
});

describe("Un fichier importé le mois suivant", () => {
  const start = [buy(fund, "2026-01-02", 9_000, 90), buy(flat, "2026-01-02", 1_000)];
  const saver = profile({ monthlySaving: 500, createdAt: "2026-01-01" });
  const late = (movements: Facts["movements"], p = saver) => run({ assets: [fund, flat], movements, profile: p }, "2027-02-03").done.filter((id) => !id.startsWith("2027-02"));
  it("coche quand même le versement fait à temps, jusqu'à trois mois en arrière", () => {
    expect(late([...start, buy(fund, "2027-01-05", 500, 5)])).toEqual(["2027-01:verser"]);
    expect(late([...start, ...["2026-10-05", "2026-11-05", "2026-12-05", "2027-01-05"].map((d) => buy(fund, d, 500, 5))]).sort()).toEqual(["2026-11:verser", "2026-12:verser", "2027-01:verser"]);
  });
  it("suit la répartition visée quand elle est choisie", () => expect(late([...start, buy(flat, "2027-01-05", 600)], aims)).toContain("2027-01:realEstate"));
  it("ne compte ni un mois trop court, ni ce qui s'est passé avant l'arrivée", () => {
    expect(late([...start, buy(fund, "2027-01-05", 100, 1)])).toEqual([]);
    expect(late([...start, buy(fund, "2027-01-05", 500, 5)], { ...saver, createdAt: "2027-01-20" })).toEqual([]);
  });
});

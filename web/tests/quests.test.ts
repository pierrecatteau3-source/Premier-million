import { describe, expect, it } from "vitest";
import { finished, monthPlan, questsOf } from "@/domain/quests";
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
    expect(before.month[0]!.text).toBe("Verse ce mois-ci dans l'immobilier, ton pilier le plus en retard");
    expect(run({ assets: [fund, flat, coin], movements: [...start, buy(flat, "2026-12-10", 600)], profile: aims }).done).toEqual(["2026-12:realEstate"]);
  });
  const heavy = [buy(fund, "2026-01-02", 6_000, 60), buy(coin, "2026-01-02", 4_000, 1)];
  const quest = (movements: Facts["movements"], today?: string) => run({ assets: [fund, coin], movements, profile: aims }, today);
  const lighten = (r: ReturnType<typeof run>) => r.month.find((q) => q.id.endsWith(":alleger"));
  it("disent quand une crypto pèse trop lourd, jamais quand c'est un fonds", () => {
    expect(lighten(quest(heavy))).toMatchObject({ text: "Bitcoin pèse trop lourd, allège-le ou n'en rachète pas", done: false });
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

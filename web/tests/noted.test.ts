import { describe, expect, it } from "vitest";
import { readBackup, writeBackup } from "@/data/backup";
import { evolution } from "@/domain/evolution";
import { editNoted, GOLD, isGold, isNoted, kindOf, noteAsset, onlyBuy, pillarOfListed, removeAsset, setMovement, type Note } from "@/domain/noted";
import type { Facts } from "@/domain/types";
import { asset, buy, estimate, facts, ledger, manual, market, series } from "./helpers";

const TODAY = "2026-12-29";
const NOW = new Date(`${TODAY}T15:00`).getTime();
let n = 0;
const newId = () => `n${++n}`;
const note = (o: Partial<Note> = {}): Note => ({ quantity: 0, value: 2150, paid: null, date: null, ...o });
const read = (f: Facts, m = market()) => ledger(f, m, TODAY);
const gains = (f: Facts, m = market()) => (["day", "month", "year", "all"] as const).map((p) => Math.round(evolution(read(f, m), p, NOW)!.gain));

describe("noter à la main", () => {
  const watch = manual({ name: "Montre", pillar: "other", kind: "other", createdAt: TODAY });

  it("se contente d'une valeur : aucun gain inventé, ni prix ni date", () => {
    const f = noteAsset(facts(), watch, note(), read(facts()), newId);
    expect(f.assets[0]).toMatchObject({ costUnknown: true, dateUnknown: true });
    expect(gains(f)).toEqual([0, 0, 0, 0]);
    expect(read(f).totalAt(TODAY)).toBe(2150);
  });

  it("montre la plus-value en tout, mais pas sur une période, quand la date manque", () => {
    const f = noteAsset(facts(), watch, note({ paid: 1800 }), read(facts()), newId);
    expect(gains(f)).toEqual([0, 0, 0, 350]);
    expect(read(f).state(f.assets[0]!)).toMatchObject({ value: 2150, cost: 1800, gain: 350 });
  });

  it("étale la plus-value depuis la date d'achat", () => {
    const f = noteAsset(facts(), watch, note({ paid: 1420, date: "2024-12-29" }), read(facts()), newId);
    expect(f.assets[0]).not.toHaveProperty("costUnknown");
    expect(gains(f)).toEqual([1, 30, 365, 730]);
  });

  it("se place au tout premier achat du compte quand il est plus ancien", () => {
    const old = manual();
    const start = facts({ assets: [old], movements: [buy(old, "2020-05-04", 1000)] });
    expect(noteAsset(start, watch, note(), read(start), newId).movements[1]!.date).toBe("2020-05-04");
  });

  it("se corrige : le prix et la date arrivent plus tard, l'achat garde son numéro", () => {
    const first = noteAsset(facts(), watch, note(), read(facts()), newId);
    const f = editNoted(first, first.assets[0]!, note({ value: 2200, paid: 1800, date: "2025-12-29" }), read(first), newId);
    expect(f.movements).toMatchObject([{ id: first.movements[0]!.id, date: "2025-12-29", amount: 1800 }]);
    expect(f.assets[0]).toEqual(watch);
    expect(f.estimates.map((e) => [e.date, e.value])).toEqual([[TODAY, 2200]]);
  });

  it("garde l'histoire quand seule la valeur change, un autre jour", () => {
    const first = noteAsset(facts(), watch, note({ paid: 1800 }), ledger(facts(), market(), "2026-11-29"), newId);
    const f = editNoted(first, first.assets[0]!, note({ value: 2180, paid: 1800 }), read(first), newId);
    expect(gains(f)).toEqual([1, 30, 30, 380]);
    expect(read(f).totalAt("2026-11-29")).toBe(2150);
  });

  it("ne touche qu'à la valeur quand il y a plusieurs opérations", () => {
    const start = facts({ assets: [watch], movements: [buy(watch, "2026-01-05", 1000), buy(watch, "2026-06-05", 500)], estimates: [estimate(watch, TODAY, 1600)] });
    expect(onlyBuy(read(start), watch.id)).toBeNull();
    const f = editNoted(start, watch, note({ value: 1700 }), read(start), newId);
    expect(f.movements).toBe(start.movements);
    expect(read(f).totalAt(TODAY)).toBe(1700);
  });

  it("se supprime entièrement, et se relit dans une sauvegarde", () => {
    const f = noteAsset(facts(), watch, note(), read(facts()), newId);
    expect(readBackup(writeBackup(f))!.facts).toEqual(f);
    expect(removeAsset(f, watch.id)).toEqual(facts());
  });
});

describe("l'or", () => {
  const gold = asset({ name: "Or", pillar: "other", kind: "gold", instrument: GOLD, createdAt: TODAY });
  const m = market({ series: [series(GOLD, [["2025-12-28", 80], ["2026-11-29", 100], ["2026-12-26", 110], ["2026-12-28", 110]])] });

  it("suit son cours au gramme", () => {
    const f = noteAsset(facts(), gold, note({ quantity: 20, value: 2200, paid: 1480 }), read(facts(), m), newId);
    expect(read(f, m).state(f.assets[0]!)).toMatchObject({ quantity: 20, value: 2200, cost: 1480, gain: 720 });
    /* Noté aujourd'hui : on ne sait pas s'il était déjà là le mois dernier */
    expect(gains(f, m)).toEqual([0, 0, 0, 720]);
  });

  it("ne gagne que depuis le jour où il est noté, quand la date manque", () => {
    const noted = { ...gold, createdAt: "2026-11-29" };
    const f = noteAsset(facts(), noted, note({ quantity: 20, value: 2000 }), ledger(facts(), m, "2026-11-29"), newId);
    expect(gains(f, m)).toEqual([0, 200, 200, 200]);
    const known = noteAsset(facts(), noted, note({ quantity: 20, value: 2000, paid: 1480 }), ledger(facts(), m, "2026-11-29"), newId);
    expect(gains(known, m)).toEqual([0, 200, 200, 720]);
    /* Sur aucune période il ne gagne plus que depuis le début */
    expect(read(known, m).valueAt(known.assets[0]!, "2025-12-30")).toBe(2000);
  });

  it("se reconnaît à son nom", () => {
    expect(["Or", "or physique", "Pièces d'or", "Ordinateur", "Oracle", "Trésor", "Livret A"].map(isGold)).toEqual([true, true, true, false, false, false, false]);
    expect([kindOf("other", "Livret A"), kindOf("other", "Montre"), kindOf("other", "Or"), kindOf("realEstate", "SCPI Corum"), kindOf("realEstate", "Studio à Lille"), kindOf("realEstate", "Maison"), kindOf("stocks", "MSCI World"), kindOf("stocks", "LVMH")]).toEqual(["savings", "other", "gold", "scpi", "rental", "home", "fund", "stock"]);
  });

  it("n'est plus « noté à la main » dès qu'un fichier parle de lui", () => {
    const f = facts({ assets: [gold], movements: [buy(gold, "2026-01-05", 1, 1), buy(gold, "2026-02-05", 1, 1, { externalId: "xtb:1" })] });
    expect(isNoted(read(f, m), gold.id)).toBe(false);
  });
});

describe("un achat de plus", () => {
  const livret = manual({ name: "Livret A", pillar: "other", kind: "savings", createdAt: TODAY });
  const first = noteAsset(facts(), livret, note({ value: 5000, paid: 5000 }), read(facts()), newId);
  const more = { ...buy(livret, TODAY, 300), id: "plus" };
  it("s'ajoute au premier, même le jour où la valeur a été notée", () => {
    const f = setMovement(first, more);
    expect(f.movements).toHaveLength(2);
    expect(read(f).totalAt(TODAY)).toBe(5300);
    expect(read(f).gainAt(TODAY)).toBe(0);
  });
  it("se corrige et s'efface sans laisser de trace", () => {
    const f = setMovement(first, more);
    expect(read(setMovement(f, { ...more, amount: 200 }, more)).totalAt(TODAY)).toBe(5200);
    expect(read(setMovement(f, null, more)).totalAt(TODAY)).toBe(5000);
  });
  it("ne change pas la valeur quand c'est le premier achat qu'on corrige", () => {
    const old = first.movements[0]!;
    expect(read(setMovement(first, { ...old, amount: 4200 }, old)).totalAt(TODAY)).toBe(5000);
  });
  it("compte ses parts quand il y a un cours", () => {
    const fund = asset();
    const f = setMovement(facts({ assets: [fund], movements: [buy(fund, "2026-01-05", 1600, 4)] }), buy(fund, TODAY, 200, 0.5));
    expect(read(f, market({ series: [series("equity:CW8.PA", [["2026-01-02", 400]])] })).totalAt(TODAY)).toBe(1800);
  });
});

describe("la catégorie d'un placement coté", () => {
  const of = (names: string[], kind: "fund" | "stock" = "fund") => names.map((name) => pillarOfListed(kind, name));
  it("met les obligations et l'or dans le stable", () => expect(new Set(of(["iShares Core € Corp Bond", "Vanguard Global Aggregate Bond", "Amundi Euro Government Bond 7-10Y", "Lyxor Smart Overnight Return", "Amundi Physical Gold ETC", "Xetra-Gold"]))).toEqual(new Set(["other"])));
  it("laisse les fonds d'actions aux actions, mines d'or et blockchain comprises", () => expect(new Set(of(["Amundi MSCI World", "VanEck Gold Miners", "Vanguard FTSE All-World High Dividend Yield", "iShares Blockchain Technology", "Amundi PEA Monde"]))).toEqual(new Set(["stocks"])));
  it("reconnaît un titre adossé au bitcoin", () => expect(of(["CoinShares Physical Bitcoin", "21Shares Ethereum Staking ETP"])).toEqual(["crypto", "crypto"]));
  it("ne confond pas une entreprise avec un fonds", () => {
    expect(of(["Goldman Sachs", "Barrick Gold", "Bitcoin Group"], "stock")).toEqual(["stocks", "stocks", "stocks"]);
    expect(of(["Invesco Physical Gold ETC"], "stock")).toEqual(["other"]);
  });
});

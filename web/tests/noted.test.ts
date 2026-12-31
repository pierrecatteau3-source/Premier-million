import { describe, expect, it } from "vitest";
import { readBackup, writeBackup } from "@/data/backup";
import { evolution } from "@/domain/evolution";
import { editNoted, GOLD, isGold, isNoted, kindOf, noteAsset, onlyBuy, removeAsset, type Note } from "@/domain/noted";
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
    expect(gains(f, m)).toEqual([0, 200, 600, 720]);
  });

  it("n'affiche que ce que le cours a fait quand le prix manque", () => {
    const f = noteAsset(facts(), gold, note({ quantity: 20, value: 2200 }), read(facts(), m), newId);
    expect(gains(f, m)).toEqual([0, 200, 600, 600]);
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

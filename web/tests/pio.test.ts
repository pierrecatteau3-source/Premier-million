import { describe, expect, it } from "vitest";
import { emptyProgress, type Facts, type Profile } from "@/domain/types";
import { checks, riskSays, says, stormSays } from "@/ui/pio";
import { priceNow } from "@/ui/words";
import { asset, buy, facts, ledger, manual, market, profile, quote } from "./helpers";

const fund = asset({ name: "ETF Monde" });
const coin = asset({ name: "Bitcoin", pillar: "crypto", kind: "crypto", instrument: "crypto:BTC" });
const flat = manual();
const euros = manual({ name: "Fonds en euros", pillar: "other", kind: "savings" });
const CHAPTERS = [0, 5, 10];
/** Espaces insécables ou non : seul le texte compte ici. */
const plain = (s: string): string => s.replace(/\u00a0/g, " ");

const at = (flags: number, movements: Facts["movements"], patch: Partial<Profile> = {}) => {
  const f: Facts = facts({ assets: [fund, coin, flat, euros], movements, profile: profile(patch), progress: { ...emptyProgress(), flags } });
  return [f, ledger(f)] as const;
};
const known = { monthlySaving: 500, monthlyExpenses: 1_000, emergencyFund: 3_500 };
const held = [buy(fund, "2026-01-02", 8_000, 80), buy(flat, "2026-01-02", 1_000), buy(fund, "2026-12-05", 500, 5)];

describe("Ce que dit Pio", () => {
  it("parle de versements, puis de répartition, puis de ce qu'un krach reprendrait", () => {
    const [first, second, third] = CHAPTERS.map((flags) => plain(says(...at(flags, held, known))));
    expect(first).toContain("tu as versé 9 500 €");
    expect(second).toContain("89 % de tes placements sont en actions. Si elles perdent 30 %, ton total recule de 27 %. Avec 55 %, ce serait 17 %.");
    expect(third).toContain("Un krach te reprendrait 2 600 €, soit 5 mois d'épargne.");
  });
  it("ne compte pas un bien noté sans date comme un versement", () => {
    const old = asset({ name: "Vieux fonds", dateUnknown: true });
    const f = facts({ assets: [old], movements: [buy(old, "2026-12-01", 9_000, 90)] });
    expect(says(f, ledger(f))).toBe("À ce stade, ce que tu verses compte bien plus que ce que tu choisis.");
  });
  it("attend un premier placement", () => {
    expect(says(...at(0, []))).toContain("Ajoute ton premier placement");
    expect(checks(...at(0, []))).toEqual([]);
  });
});

describe("Les trois règles du chapitre", () => {
  const ok = (flags: number, movements = held, patch: Partial<Profile> = known) => checks(...at(flags, movements, patch)).map((c) => c.ok);
  it("changent avec lui", () => {
    /* Versé, trois mois de côté, rien de trop lourd. Ensuite le pilier est trop gros, puis il faut six mois et du stable */
    expect(CHAPTERS.map((flags) => ok(flags))).toEqual([[true, true, true], [false, true, true], [false, false, true]]);
  });
  it("demandent ce qui manque", () => expect(ok(0, held, {})).toEqual([null, null, true]));
  it("suivent la cible choisie plutôt que le repère", () => {
    const calm = [buy(fund, "2026-01-02", 8_000, 80), buy(euros, "2026-01-02", 2_000)];
    expect(ok(10, calm)[1]).toBe(false);
    expect(ok(10, calm, { ...known, targetsChosen: true, targets: [80, 0, 0, 20] })[1]).toBe(true);
  });
  it("nomment la crypto qui pèse trop", () => {
    const heavy = checks(...at(0, [buy(fund, "2026-01-02", 5_000, 50), buy(coin, "2026-01-02", 5_000, 1)], known))[2]!;
    expect([plain(heavy.text), heavy.ok]).toEqual(["Bitcoin pèse 50 %, vise 30 % au plus", false]);
  });
});

describe("Le même risque, lu à chaque chapitre", () => {
  it("se rattrape, se répartit, puis se met à l'abri", () => {
    const read = CHAPTERS.map((flags) => plain(riskSays(at(flags, held, known)[0], [9_500, 0, 0, 0])));
    expect(read[0]).toContain("soit 2 mois de versements. À ce stade, ça se rattrape vite.");
    expect(read[1]).toContain("Ajoute un pilier");
    expect(read[2]).toContain("en mettre à l'abri");
  });
  it("compare un krach au repère", () => {
    const storm = CHAPTERS.map((flags) => plain(stormSays(at(flags, held, known)[0], [10_000, 0, 0, 0])));
    expect(storm).toEqual(["À ce stade, ça se rattrape : c'est 6 mois de versements.", "Avec le repère du chapitre, ce serait 2 375 €.", "C'est 6 mois d'épargne. Avec le repère du chapitre, ce serait 1 625 €."]);
    expect(stormSays(at(5, held)[0], [0, 0, 10_000, 0])).toContain("moins qu'avec le repère");
  });
});

describe("Le prix d'un placement", () => {
  const show = (a: typeof coin, price?: number) => {
    const book = ledger({ assets: [a], movements: [buy(a, "2026-12-01", 1_500, 0.02)] }, price ? market({ quotes: [quote(a.instrument!, price, "2026-12-29")] }) : undefined);
    const shown = priceNow(book.state(a));
    return shown && plain(shown);
  };
  it("est celui d'une part, pas ce qu'on détient", () => {
    expect(show(coin, 78_420.4)).toBe("78 420 €");
    expect(show(asset({ name: "Or", kind: "gold", pillar: "other", instrument: "metal:XAU" }), 129.4)).toBe("129,40 € le g");
  });
  it("n'existe pas sans cours : le prix payé n'est pas un prix du jour", () => {
    expect(show(coin)).toBeNull();
    expect(priceNow(ledger({ assets: [flat], movements: [buy(flat, "2026-01-02", 1_000)] }).state(flat))).toBeNull();
  });
});

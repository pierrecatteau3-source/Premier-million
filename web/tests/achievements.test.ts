import { describe, expect, it } from "vitest";
import { PRIVATE_IDS, PUBLIC_IDS } from "@shared/achievements";
import { RULE_IDS, hasRecovered, levelOf, newlyUnlocked, points, status, type Context } from "@/domain/achievements";
import type { Facts, Market } from "@/domain/types";
import { emptyProgress } from "@/domain/types";
import { asset, buy, context, income, manual, market, profile, sell, series } from "./helpers";
import { SUCCES } from "@/engine/succes.js";

const CW8 = "equity:CW8.PA";
const crypto = () => asset({ pillar: "crypto", kind: "crypto", instrument: "crypto:BTC" });
const worth = (value: number) => { const h = manual({ pillar: "other", kind: "savings" }); return context({ assets: [h], movements: [buy(h, "2026-12-01", value)] }); };
const earned = (gain: number, paid = 100_000) => { const a = asset(); return context({ assets: [a], movements: [buy(a, "2026-12-01", paid, 1)] }, market({ series: [series(CW8, [["2026-12-01", paid], ["2026-12-28", paid + gain]])] })); };
/** Arrivé il y a longtemps : tout ce qui suit a été vécu dans l'appli */
const OLD = "2015-01-01";
const paid = (months: string[], today = "2026-12-29", createdAt = OLD) => { const h = manual(); return context({ assets: [h], movements: months.map((m) => buy(h, `${m}-05`, 100)), profile: profile({ createdAt }) }, market(), today); };
const put = (amount: number, monthlySaving: number) => { const h = manual(); return context({ assets: [h], movements: [buy(h, "2026-12-05", amount)], profile: profile({ monthlySaving }) }); };
const many = (n: number, kind: Facts["assets"][number]["kind"] = "gold", pillar: Facts["assets"][number]["pillar"] = "other") => owns(...Array.from({ length: n }, () => ({ pillar, kind, v: 1 })));
const incomes = (n: number) => { const a = manual(); return context({ assets: [a], movements: [buy(a, "2026-01-01", 100), ...range(2026, n).map((m) => income(a, `${m}-10`, 1))] }); };
const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => `${from + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`);
const marked = (id: string) => context({ progress: { ...emptyProgress(), marks: { [id]: "2026-12-29" } } });
const owns = (...l: { pillar: Facts["assets"][number]["pillar"]; kind: Facts["assets"][number]["kind"]; v: number }[]) => { const as = l.map((o) => manual({ pillar: o.pillar, kind: o.kind })); return context({ assets: as, movements: as.map((a, i) => buy(a, "2026-12-01", l[i]!.v)) }); };
const waves = (closes: number[], o: { paidEvery?: boolean; sellIn?: string; createdAt?: string } = {}): Context => {
  const a = asset();
  const month = (i: number) => `2026-${String(i + 1).padStart(2, "0")}`;
  const s = series(CW8, closes.map((c, i) => [`${month(i)}-01`, c]));
  const movements = [buy(a, "2026-01-01", closes[0]! * 100, 100), ...(o.paidEvery ? closes.slice(1).map((c, i) => buy(a, `${month(i + 1)}-02`, c, 1)) : []), ...(o.sellIn ? [sell(a, `${o.sellIn}-10`, 10, 1)] : [])];
  return context({ assets: [a], movements, profile: profile({ createdAt: o.createdAt ?? OLD }) }, market({ series: [s] }));
};
/** Pile sur la répartition courante, choisie ou pas. */
const straight = (targetsChosen: boolean) => { const c = owns({ pillar: "stocks", kind: "fund", v: 45 }, { pillar: "crypto", kind: "crypto", v: 15 }, { pillar: "realEstate", kind: "scpi", v: 30 }, { pillar: "other", kind: "gold", v: 10 }); return context({ ...c.facts, profile: profile({ targetsChosen }) }); };
const note = (text: string, date = "2026-01-01", verdict: -1 | 0 | 1 | 2 = -1) => ({ id: text + date, date, text, verdict });
const snow = (createdAt: string) => { const a = asset(); return context({ assets: [a], movements: [buy(a, "2026-12-01", 100, 1)], profile: profile({ createdAt }) }, market({ series: [series(CW8, [["2026-12-01", 100], ["2026-12-28", 250]])] })); };
const notes = (n: number) => context({ decisions: Array.from({ length: n }, (_, i) => note(`Décision ${i}`)) });

/** Pour chaque succès : une situation qui le donne, et une toute proche qui ne le donne pas. */
const CASES: Record<string, [yes: () => Context, no: () => Context]> = {
  pas: [() => worth(1), () => context()],
  chariot: [() => { const h = manual(); return context({ assets: [h], movements: range(1, 5).map((_, i) => buy(h, `2026-12-0${i + 1}`, 1)) }); }, () => { const h = manual(); return context({ assets: [h], movements: [...range(1, 9).map((_, i) => buy(h, `2026-11-0${i + 1}`, 1)), ...range(1, 4).map((_, i) => buy(h, `2026-12-0${i + 1}`, 1))] }); }],
  drapeau: [() => many(3, "stock", "stocks"), () => many(2, "stock", "stocks")],
  bitcoin: [() => { const a = crypto(); return context({ assets: [a], movements: [buy(a, "2026-01-01", 1, 1)], profile: profile({ createdAt: "2026-09-30" }) }); }, () => { const a = crypto(); return context({ assets: [a], movements: [buy(a, "2026-01-01", 1, 1)], profile: profile({ createdAt: "2026-10-01" }) }); }],
  maison: [() => context({ assets: [manual()] }), () => context({ assets: [asset()] })],
  cochon: [() => put(200, 200), () => put(199, 200)],
  euro: [() => context({ profile: profile({ emergencyFund: 1500, monthlyExpenses: 1500 }) }), () => context({ profile: profile({ emergencyFund: 1500 }) })],
  carte: [() => context({ profile: profile({ monthlySaving: 1, emergencyFund: 1, monthlyExpenses: 1, birthYear: 1995 }) }), () => context({ profile: profile({ monthlySaving: 1, emergencyFund: 1, birthYear: 1995 }) })],
  avion: [() => context({ profile: profile({ targetsChosen: true }) }), () => context()],
  borne: [() => worth(1e3), () => worth(999)], de: [() => worth(5e3), () => worth(4999)], medaille: [() => worth(1e4), () => worth(9999)], marches: [() => worth(25e3), () => worth(24999)],
  barres: [() => worth(5e4), () => worth(49999)], casque: [() => worth(1e5), () => worth(99999)], mallette: [() => worth(145e3), () => worth(144999)], etoile: [() => worth(25e4), () => worth(249999)],
  sablier: [() => worth(5e5), () => worth(499999)], lunettes: [() => worth(9e5), () => worth(899999)], trophee: [() => worth(1e6), () => worth(999999)],
  calendrier: [() => paid(["2026-10", "2026-11", "2026-12"]), () => paid(["2026-11", "2026-12"])],
  coureur: [() => paid(range(2026, 6), "2026-06-20"), () => paid(range(2026, 5), "2026-05-20")],
  basket: [() => paid(range(2025, 12)), () => paid(range(2025, 11))],
  haltere: [() => paid(range(2023, 24)), () => paid(range(2023, 23))],
  ble: [() => paid(range(2023, 36)), () => paid(range(2023, 35))],
  sapin: [() => paid(range(2021, 60)), () => paid(range(2021, 59))],
  gateau: [() => context({ profile: profile({ createdAt: "2025-12-29" }) }), () => context({ profile: profile({ createdAt: "2025-12-30" }) })],
  cadeau: [() => paid(["2025-01"]), () => paid(["2025-01"], "2026-12-29", "2025-01-06")],
  chevrons: [() => put(300, 200), () => put(299, 200)],
  joker: [() => paid(range(2025, 12)), () => paid(range(2025, 12).filter((m) => m !== "2025-07"))],
  marteau: [() => many(10), () => many(9)],
  tabouret: [() => owns({ pillar: "stocks", kind: "fund", v: 80 }, { pillar: "crypto", kind: "crypto", v: 10 }, { pillar: "other", kind: "gold", v: 10 }), () => owns({ pillar: "stocks", kind: "fund", v: 81 }, { pillar: "crypto", kind: "crypto", v: 10 }, { pillar: "other", kind: "gold", v: 9 })],
  epees: [() => owns({ pillar: "stocks", kind: "fund", v: 1 }, { pillar: "crypto", kind: "crypto", v: 1 }, { pillar: "other", kind: "gold", v: 1 }, { pillar: "realEstate", kind: "scpi", v: 1 }), () => owns({ pillar: "stocks", kind: "fund", v: 40 }, { pillar: "crypto", kind: "crypto", v: 40 }, { pillar: "other", kind: "gold", v: 16 }, { pillar: "realEstate", kind: "scpi", v: 4 })],
  pouce: [() => context({ progress: { ...emptyProgress(), quests: { "2026-12:crypto": "2026-12-05" } } }), () => context()],
  cerises: [() => owns({ pillar: "stocks", kind: "fund", v: 1 }, { pillar: "stocks", kind: "stock", v: 1 }, { pillar: "crypto", kind: "crypto", v: 1 }, { pillar: "realEstate", kind: "home", v: 1 }), () => owns({ pillar: "stocks", kind: "fund", v: 1 }, { pillar: "crypto", kind: "crypto", v: 1 }, { pillar: "realEstate", kind: "home", v: 1 })],
  panier: [() => many(5), () => many(4)],
  vagues: [() => owns({ pillar: "stocks", kind: "fund", v: 35 }, { pillar: "realEstate", kind: "scpi", v: 25 }, { pillar: "other", kind: "gold", v: 40 }), () => owns({ pillar: "stocks", kind: "fund", v: 1 })],
  balance: [() => straight(true), () => straight(false)],
  lit: [() => context({ profile: profile({ emergencyFund: 1000 }) }), () => context({ profile: profile({ emergencyFund: 999 }) })],
  parapluie: [() => context({ profile: profile({ emergencyFund: 4500, monthlyExpenses: 1500 }) }), () => context({ profile: profile({ emergencyFund: 4500 }) })],
  bouclier: [() => context({ profile: profile({ emergencyFund: 8000 }) }), () => context({ profile: profile({ emergencyFund: 7999 }) })],
  orage: [() => marked("orage"), () => context()],
  pluie: [() => waves([100, 90, 95], { paidEvery: true }), () => waves([100, 90, 95], { paidEvery: true, createdAt: "2026-03-01" })],
  ancre: [() => waves([100, 90, 80, 85]), () => waves([100, 90, 80, 85], { sellIn: "2026-03" })],
  coq: [() => waves([100, 90, 105]), () => waves([100, 98, 105])],
  tortue: [() => { const a = manual(); return context({ assets: [a], movements: [buy(a, "2020-01-01", 1)], profile: profile({ createdAt: "2025-12-29" }) }); }, () => { const a = manual(); return context({ assets: [a], movements: [buy(a, "2020-01-01", 9)], profile: profile({ createdAt: "2025-12-30" }) }); }],
  germe: [() => earned(250), () => earned(249)], pot: [() => earned(1e3), () => earned(999)], pomme: [() => earned(5e3), () => earned(4999)], raisin: [() => earned(1e4), () => earned(9999)], grange: [() => earned(5e4), () => earned(49999)],
  feuille: [() => earned(50, 100), () => earned(49, 100)],
  pieces: [() => earned(100, 100), () => earned(99, 100)],
  cle: [() => incomes(6), () => incomes(5)],
  flocon: [() => snow(OLD), () => snow("2026-12-01")],
  moitie: [() => earned(101, 100), () => earned(100, 100)],
  registre: [() => notes(3), () => notes(2)], plume: [() => notes(10), () => notes(9)], parchemin: [() => notes(25), () => notes(24)],
  ampoule: [() => context({ decisions: [note("Acheter du Bitcoin en décembre, pour diversifier.")] }), () => context({ decisions: [note("Attendre.")] })],
  retour: [() => marked("retour"), () => notes(1)],
  oeil: [() => context({ decisions: [note("A", "2026-01-01", 0)] }), () => notes(1)],
  gomme: [() => context({ decisions: [note("A", "2026-01-01", 2)] }), () => context({ decisions: [note("A", "2026-01-01", 0)] })],
  ...Object.fromEntries(["boussole", "volcan", "spirale", "loupe", "eclair", "fusee", "ptero", "lune", "feux"].map((id) => [id, [() => marked(id), () => context()]] as const)),
  cintre: [() => context({}, market(), "2026-12-29", 8), () => context({}, market(), "2026-12-29", 7)],
  pinceau: [() => context({}, market(), "2026-12-29", 0, 5), () => context({}, market(), "2026-12-29", 0, 4)],
  zeros: [() => worth(3000), () => worth(3001)],
};

describe("les 75 succès", () => {
  it("ont chacun une règle, un cas de test et une place parmi les publics ou les privés", () => {
    const ids = (SUCCES as { id: string }[]).map((s) => s.id).sort();
    expect(ids).toHaveLength(75);
    expect([...RULE_IDS].sort()).toEqual(ids);
    expect(Object.keys(CASES).sort()).toEqual(ids);
    expect([...PRIVATE_IDS, ...PUBLIC_IDS].sort()).toEqual(ids);
  });

  for (const [id, [yes, no]] of Object.entries(CASES)) {
    it(`${id} : se gagne, et pas trop tôt`, () => {
      expect(status(id, yes()).ok).toBe(true);
      expect(status(id, no()).ok).toBe(false);
    });
  }

  it("ne révèlent pas de montant quand ils sont publics", () => {
    for (const s of SUCCES as { id: string; dit: string; cap?: number; gain?: number }[]) if (/€/.test(s.dit) || s.cap || s.gain) expect(PRIVATE_IDS).toContain(s.id);
  });

  it("restent gagnés quand le marché baisse", () => {
    const h = manual();
    const c = context({ assets: [h], movements: [buy(h, "2026-12-01", 900)], progress: { ...emptyProgress(), unlocked: { borne: "2026-06-01" } } });
    expect(status("borne", c)).toMatchObject({ ok: true, part: 1 });
    expect(newlyUnlocked(c)).not.toContain("borne");
  });

  it("ne pleuvent pas le jour d'un gros import", () => {
    const [fund, share, other] = [asset(), asset({ kind: "stock", instrument: "equity:AI.PA" }), asset({ instrument: "equity:PAEEM.PA" })];
    const months = range(2021, 71);
    const movements = months.flatMap((m, i) => [buy(fund, `${m}-05`, 100, 1), ...(i % 6 ? [] : [buy(share, `${m}-08`, 80, 1), income(share, `${m}-20`, 4)]), ...(i % 9 ? [] : [buy(other, `${m}-12`, 60, 1)])]);
    const c = context({ assets: [fund, share, other], movements, profile: profile({ createdAt: "2026-12-29" }) }, market({ series: [series(CW8, [["2021-01-05", 100], ["2023-01-05", 80], ["2026-12-28", 104]])] }));
    expect(c.streak.best).toBeGreaterThan(60);
    expect(newlyUnlocked(c).sort()).toEqual(["borne", "cle", "de", "germe", "pas"]);
  });

  it("n'offrent rien à une île vide", () => expect(newlyUnlocked(context())).toEqual([]));
});

describe("points et niveau", () => {
  it("ne comptent jamais un succès lié à un montant", () => {
    const metals = { trophee: 3, pas: 0 };
    expect(points({ unlocked: { trophee: "x" }, quests: {} }, metals, 0)).toBe(0);
    expect(points({ unlocked: { trophee: "x", pas: "x" }, quests: { "2026-12:crypto": "x" } }, metals, 2)).toBe(20 + 60 + 20);
  });
  it("montent d'un niveau à la fois", () => {
    expect(levelOf(0)).toEqual({ level: 1, have: 0, need: 100 });
    expect(levelOf(100)).toEqual({ level: 2, have: 0, need: 150 });
    expect(levelOf(5000).need).toBe(500);
  });
});

it("retrouver son plus haut demande une vraie baisse", () => {
  const m = (gain: number, value: number) => ({ month: "2026-01", net: 0, sells: 0, income: 0, gain, value });
  expect(hasRecovered([{ ...m(0, 100), net: 100 }, m(-10, 90), m(5, 95)])).toBe(false);
  expect(hasRecovered([{ ...m(0, 100), net: 100 }, m(-10, 90), m(12, 102)])).toBe(true);
});
export type { Market };

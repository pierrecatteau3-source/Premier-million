import { describe, expect, it } from "vitest";
import type { Group } from "@shared/api";
import { totalText, type Belt, type Bet, type Debt, type Player, type Poll, type Slate } from "@shared/bets";
import { readBackup, writeBackup } from "@/data/backup";
import { awaits, calls, crownedBy, dueOf, hasLastWord, inOrder, pollStep, reignDays, sceneOf, settledStakes, sides, titleBetween, waiting, winsOf } from "@/domain/bets";
import { nextSunday } from "@/domain/dates";
import { dareOf } from "@/domain/quests";
import { reminderOf } from "@/domain/reminder";
import { asset, buy, facts, profile, sell } from "./helpers";

const [me, tom, lea] = [{ id: "moi", pseudo: "Moi" }, { id: "tom", pseudo: "Tom" }, { id: "lea", pseudo: "Léa" }];
const today = "2027-01-02";
const bet = (o: Partial<Bet> = {}): Bet => ({ id: "b", from: tom, to: me, text: "Il pleut demain", stake: { euros: 5 }, endsOn: "2027-01-09", state: "sent", why: null, winner: null, claimedBy: null, votes: { from: 0, to: 0 }, myVote: null, fresh: false, double: false, erased: false, crown: null, createdAt: 1, ...o });
const debt = (o: Partial<Debt> = {}): Debt => ({ id: "d", from: tom, to: me, text: "Un ciné", stake: { euros: 10 }, state: "open", bet: null, doubling: false, createdAt: 1, ...o });
const poll = (o: Partial<Poll> = {}): Poll => ({ id: "q", group: "g", from: tom, text: "Il neige à Noël", stake: { euros: 5 }, endsOn: "2027-01-09", state: "on", answer: null, sides: [{ ...tom, yes: true, says: null }], createdAt: 1, ...o });
const belt = (o: Partial<Belt> = {}): Belt => ({ group: "g", holder: tom, since: Date.parse("2026-12-30"), defenses: 0, refused: 0, victim: null, hat: null, photo: null, ...o });
const slate = (o: Partial<Slate> = {}): Slate => ({ bets: [], debts: [], polls: [], belts: [], records: {}, ...o });
const group = (id: string, members: Player[]): Group => ({ id, name: id, code: "", isOwner: false, members: members.map((m) => ({ ...m, isOwner: false, joinedAt: 1, progress: null })) });

describe("les défis, vus par moi", () => {
  it("dit ce qui attend quelque chose de moi", () => {
    const mine = (o: Partial<Bet>) => awaits(bet(o), me.id, today);
    expect(mine({})).toBe(true);
    expect(mine({ from: me, to: tom })).toBe(false);
    expect(mine({ state: "on" })).toBe(false);
    expect(mine({ state: "on", endsOn: today })).toBe(true);
    expect(mine({ state: "claimed", claimedBy: tom.id })).toBe(true);
    expect(mine({ state: "claimed", claimedBy: me.id })).toBe(false);
    expect(mine({ state: "won", winner: me.id })).toBe(false);
    expect(mine({ state: "won", winner: me.id, fresh: true })).toBe(true);
  });

  it("ne demande à un témoin que son vote", () => {
    const seen = (o: Partial<Bet>) => awaits(bet({ to: lea, ...o }), me.id, today);
    expect(seen({ state: "on", endsOn: today })).toBe(false);
    expect(seen({ state: "vote" })).toBe(true);
    expect(seen({ state: "vote", myVote: tom.id })).toBe(false);
    expect(sceneOf(bet({ to: lea, state: "on" }), me.id)).toBeNull();
  });

  it("compte aussi les dettes à confirmer, et range l'urgent d'abord", () => {
    const list = [bet({ id: "fini", state: "won", winner: me.id }), bet({ id: "court", state: "on" }), bet({ id: "recu" }), bet({ id: "autres", to: lea, state: "on" })];
    expect(inOrder(list, me.id, today).map((b) => b.id)).toEqual(["recu", "court", "autres", "fini"]);
    expect(waiting(slate({ bets: list, debts: [debt({ from: me, to: tom, state: "asked" }), debt({ state: "asked" })] }), me.id, today)).toBe(2);
  });
});

describe("la ceinture, vue par moi", () => {
  const list = [group("g", [me, tom, lea]), group("h", [me, lea])];
  it("est en jeu entre deux membres du même groupe, ou à prendre si personne ne la porte", () => {
    expect(titleBetween(me.id, tom.id, [belt()], list)).toEqual({ held: belt(), free: false });
    expect(titleBetween(me.id, lea.id, [belt()], list)).toEqual({ held: null, free: true });
    expect(titleBetween(me.id, tom.id, [belt({ group: "ailleurs" })], list)).toEqual({ held: null, free: true });
    expect(reignDays(belt(), Date.parse("2027-01-02T10:00"))).toBe(3);
  });
  it("donne le dernier mot au champion, jamais dans son propre pari", () => {
    const mine = [belt({ holder: me })];
    expect(hasLastWord(bet({ from: tom, to: lea }), me.id, mine, list)).toBe(true);
    expect(hasLastWord(bet(), me.id, mine, list)).toBe(false);
    expect(hasLastWord(bet({ from: tom, to: lea }), me.id, [belt()], list)).toBe(false);
  });
  it("dit qui vient de la prendre, et ce qu'on doit après un quitte ou double", () => {
    expect(crownedBy(bet({ state: "won", winner: me.id, crown: "taken" }))).toEqual(me);
    expect(crownedBy(bet({ state: "off", crown: "dodged" }))).toEqual(tom);
    expect(crownedBy(bet({ state: "won", winner: me.id }))).toBeNull();
    expect(dueOf(bet({ double: true }))).toEqual({ euros: 10 });
    expect(dueOf(bet({ double: true, erased: true }))).toBeNull();
  });
  it("fait gagner les trois succès de parieur", () => {
    expect(winsOf(slate({ records: { tom: [2, 0] } }), me.id)).toEqual([]);
    expect(winsOf(slate({ records: { tom: [0, 1] }, belts: [belt({ holder: me })], bets: [bet({ double: true, winner: me.id })] }), me.id)).toEqual(["orage", "eclair", "fusee"]);
  });
});

describe("la question du groupe", () => {
  const both = [{ ...tom, yes: true, says: null }, { ...me, yes: false, says: null }];
  it("demande un camp, puis ce qui s'est passé, et rien quand personne n'est en face", () => {
    expect(pollStep(poll(), me.id, today)).toBe("side");
    expect(pollStep(poll({ sides: both }), me.id, today)).toBe("wait");
    expect(pollStep(poll({ sides: both, endsOn: today }), me.id, today)).toBe("say");
    expect(pollStep(poll({ sides: [{ ...me, yes: true, says: null }], endsOn: today }), me.id, today)).toBe("wait");
    expect(pollStep(poll({ endsOn: "2027-01-01" }), me.id, today)).toBe("wait");
    expect(pollStep(poll({ sides: both, state: "done", answer: true }), me.id, today)).toBe("wait");
  });
  it("n'appelle que ceux qui ont joué", () => expect(calls(slate({ polls: [poll(), poll({ sides: both, endsOn: today })] }), me.id, today)).toBe(1));
});

describe("le pari des quêtes", () => {
  const a = asset();
  const none = { week: [], month: [] };
  const todo = { week: [], month: [{ id: "m", text: "", why: "", done: false, do: "add" as const }] };
  it("parie d'abord le versement du mois, sans dire combien", () => {
    const dare = (savingDay: number, day = today) => dareOf({ profile: profile({ monthlySaving: 700, savingDay }), movements: [] }, none, day);
    expect(dare(10)).toEqual({ text: "Je fais mon versement du mois avant le 10 janvier", pitch: "Parie une pizza que tu verses avant le 10 janvier", until: "2027-01-10" });
    expect(dare(10, "2027-01-12")!.until).toBe("2027-01-31");
    expect(dare(0)!.text).not.toContain("700");
    expect(dare(10, "2027-01-31")).toBeNull();
  });
  it("puis les quêtes, et rien quand tout est fait", () => {
    const paid = { profile: profile({ monthlySaving: 700 }), movements: [buy(a, today, 700)] };
    expect(dareOf(paid, todo, today)!.until).toBe("2027-01-31");
    expect(dareOf(paid, none, today)).toBeNull();
  });
  it("vise le dimanche qui vient, jamais aujourd'hui", () => expect([nextSunday("2027-01-02"), nextSunday("2027-01-03"), nextSunday("2027-01-04")]).toEqual(["2027-01-03", "2027-01-10", "2027-01-10"]));
});

describe("l'ardoise", () => {
  it("garde les deux côtés entiers, même avec la même personne", () => {
    const { owed, owing } = sides([debt(), debt({ stake: { thing: "une pizza" } }), debt({ from: me, to: tom, stake: { euros: 7 } }), debt({ state: "asked", stake: { euros: 50 } })], me.id);
    expect(totalText(settledStakes(owed))).toBe("10\u00a0€ et une pizza");
    expect(totalText(settledStakes(owing))).toBe("7\u00a0€");
  });
});

describe("le jour du versement", () => {
  const a = asset();
  it("part avec le mois déjà versé, jamais le montant", () => {
    const f = (movements = [buy(a, "2027-01-02", 800)], savingDay = 5) => reminderOf({ profile: profile({ savingDay }), movements }, today);
    expect(f()).toEqual({ day: 5, paid: "2027-01" });
    expect(f([buy(a, "2026-12-05", 800), sell(a, "2027-01-02", 100)])).toEqual({ day: 5, paid: null });
    expect(f(undefined, 0)).toEqual({ day: null, paid: null });
  });

  it("manque aux sauvegardes d'avant, qui se lisent toujours", () => {
    const old = JSON.parse(writeBackup(facts({ profile: profile({ savingDay: 5 }) }))) as { facts: { profile: { savingDay?: number } } };
    expect(readBackup(JSON.stringify(old))!.facts.profile.savingDay).toBe(5);
    delete old.facts.profile.savingDay;
    expect(readBackup(JSON.stringify(old))!.facts.profile.savingDay).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { totalText, type Bet, type Debt } from "@shared/bets";
import { readBackup, writeBackup } from "@/data/backup";
import { awaits, inOrder, sceneOf, settledStakes, sides, waiting } from "@/domain/bets";
import { reminderOf } from "@/domain/reminder";
import { asset, buy, facts, profile, sell } from "./helpers";

const [me, tom, lea] = [{ id: "moi", pseudo: "Moi" }, { id: "tom", pseudo: "Tom" }, { id: "lea", pseudo: "Léa" }];
const today = "2027-01-02";
const bet = (o: Partial<Bet> = {}): Bet => ({ id: "b", from: tom, to: me, text: "Il pleut demain", stake: { euros: 5 }, endsOn: "2027-01-09", state: "sent", why: null, winner: null, claimedBy: null, votes: { from: 0, to: 0 }, myVote: null, fresh: false, createdAt: 1, ...o });
const debt = (o: Partial<Debt> = {}): Debt => ({ id: "d", from: tom, to: me, text: "Un ciné", stake: { euros: 10 }, state: "open", createdAt: 1, ...o });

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
    expect(waiting({ bets: list, debts: [debt({ from: me, to: tom, state: "asked" }), debt({ state: "asked" })] }, me.id, today)).toBe(2);
  });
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

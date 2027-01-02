import { Buffer } from "node:buffer";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { canDouble, totalText, twice, type Belt, type Poll } from "@shared/bets";
import { askResults, settleDue } from "../server/bets";
import { shareOut } from "../server/polls";
import { DAY, inDays, startFriends, type Person } from "./server.helpers";

let f: Awaited<ReturnType<typeof startFriends>>;
let lou: Person, sam: Person, max: Person, zoe: Person, eve: Person;
beforeAll(async () => {
  f = await startFriends();
  ({ lou, sam, max, zoe, eve } = f);
});
afterAll(() => f.s.stop());
afterEach(() => f.wipe());

const belt = async (p: Person = zoe): Promise<Belt | undefined> => (await f.slate(p)).belts[0];
const PHOTO = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5]).toString("base64");

describe("la ceinture", () => {
  it("va au premier vainqueur, se défend, puis se prend", async () => {
    expect(await belt()).toBeUndefined();
    const first = await f.beat(lou, sam);
    expect(await belt()).toMatchObject({ group: f.group, holder: { pseudo: "Lou" }, defenses: 0 });
    expect((await f.find(sam, first))!.crown).toBe("first");
    const held = await f.beat(lou, max);
    expect(await belt()).toMatchObject({ holder: { pseudo: "Lou" }, defenses: 1 });
    expect((await f.find(lou, held))!.crown).toBeNull();
    /* Un pari entre deux autres ne change rien */
    await f.beat(sam, max);
    expect(await belt()).toMatchObject({ holder: { pseudo: "Lou" }, defenses: 1 });
    const taken = await f.beat(zoe, lou);
    expect(await belt()).toMatchObject({ holder: { pseudo: "Zoe" }, defenses: 0 });
    expect((await f.find(lou, taken))!.crown).toBe("taken");
    expect((await f.slate(eve)).belts).toEqual([]);
  });
  it("tombe après deux défis refusés de suite, pas si l'un des deux est accepté ou repris", async () => {
    await f.beat(lou, sam);
    const refuse = async (from: Person): Promise<string> => {
      const { id } = (await f.send(from, lou)).body;
      await lou.post(`/bets/${id}/answer`, { yes: false });
      return id;
    };
    await refuse(max);
    expect(await belt()).toMatchObject({ holder: { pseudo: "Lou" }, refused: 1 });
    await f.start(sam, lou);
    expect(await belt()).toMatchObject({ refused: 0 });
    await refuse(max);
    const back = (await f.send(zoe, lou)).body.id;
    await zoe.post(`/bets/${back}/answer`, { yes: false });
    expect(await belt()).toMatchObject({ holder: { pseudo: "Lou" }, refused: 1 });
    const last = await refuse(zoe);
    expect(await belt()).toMatchObject({ holder: { pseudo: "Zoe" }, refused: 0, defenses: 0 });
    expect((await f.find(zoe, last))!.crown).toBe("dodged");
  });
  it("compte un défi laissé sans réponse comme un refus", async () => {
    await f.beat(lou, sam);
    await f.send(max, lou);
    await f.send(zoe, lou);
    const notices = await settleDue(f.s.env, Date.now() + 4 * DAY);
    expect(await belt()).toMatchObject({ holder: { pseudo: expect.stringMatching(/Max|Zoe/) as string } });
    expect(notices.map((n) => n.title).sort()).toEqual(["La ceinture est à toi !", "Tu perds la ceinture"]);
  });
  it("se libère après trente jours sans défense, mais pas pendant un combat", async () => {
    await f.beat(lou, sam);
    const fight = await f.start(max, lou, { endsOn: inDays(60) });
    await settleDue(f.s.env, Date.now() + 31 * DAY);
    expect(await belt()).toBeDefined();
    await f.s.DB.prepare("DELETE FROM bets WHERE id = ?").bind(fight).run();
    await settleDue(f.s.env, Date.now() + 29 * DAY);
    expect(await belt()).toBeDefined();
    await settleDue(f.s.env, Date.now() + 31 * DAY);
    expect(await belt()).toBeUndefined();
  });
  it("donne le chapeau et la photo, et les reprend en changeant de mains", async () => {
    await f.beat(lou, sam);
    const hat = (p: Person, victim: string | null) => p.put(`/belts/${f.group}/hat`, { victim, hat: "caca" });
    expect((await hat(sam, max.id)).status).toBe(403);
    expect((await hat(lou, lou.id)).status).toBe(403);
    expect((await hat(lou, eve.id)).status).toBe(403);
    expect((await hat(lou, sam.id)).status).toBe(204);
    expect(await belt()).toMatchObject({ victim: sam.id, hat: "caca" });
    expect((await sam.put(`/belts/${f.group}/photo`, { photo: PHOTO })).status).toBe(403);
    expect((await lou.put(`/belts/${f.group}/photo`, { photo: Buffer.from("<svg>").toString("base64") })).status).toBe(400);
    expect((await lou.put(`/belts/${f.group}/photo`, { photo: PHOTO })).status).toBe(204);
    expect((await belt())!.photo).toBeGreaterThan(0);
    const url = `https://pm.test/api/belts/${f.group}/photo`;
    const { app } = await import("../server/index");
    const seen = await app.request(url, { headers: { cookie: zoe.cookie } }, f.s.env);
    expect([seen.status, seen.headers.get("content-type"), Buffer.from(await seen.arrayBuffer()).toString("base64")]).toEqual([200, "image/jpeg", PHOTO]);
    expect((await app.request(url, { headers: { cookie: eve.cookie } }, f.s.env)).status).toBe(404);
    expect((await app.request(url, {}, f.s.env)).status).toBe(401);
    await f.beat(sam, lou);
    expect(await belt()).toMatchObject({ holder: { pseudo: "Sam" }, victim: null, hat: null, photo: null });
    expect(await f.s.DB.prepare("SELECT photo FROM belts").first()).toEqual({ photo: null });
  });
  it("donne le dernier mot au champion quand le vote est à égalité", async () => {
    await f.beat(max, lou);
    const id = await f.start(lou, sam);
    for (const p of [lou, sam]) await p.post(`/bets/${id}/result`, { won: true });
    await zoe.post(`/bets/${id}/vote`, { for: lou.id });
    await max.post(`/bets/${id}/vote`, { for: sam.id });
    expect(await f.find(lou, id)).toMatchObject({ state: "won", winner: sam.id });
  });
  it("revient au groupe quand le champion s'en va", async () => {
    const guest = f.s.browser("5.0.0.9");
    const { code } = (await lou.get<{ code: string }[]>("/groups")).body[0]!;
    const { id } = (await guest.post<{ id: string }>("/account", { pseudo: "Ana", key: "a".repeat(64), code })).body;
    await f.beat(Object.assign(guest, { id }), sam);
    expect(await belt()).toMatchObject({ holder: { pseudo: "Ana" } });
    await guest.post(`/groups/${f.group}/leave`);
    expect(await belt()).toBeUndefined();
  });
  it("compte les victoires contre chaque ami", async () => {
    await f.beat(lou, sam);
    await f.beat(sam, lou);
    await f.beat(lou, sam);
    expect((await f.slate(lou)).records).toEqual({ [sam.id]: [2, 1] });
    expect((await f.slate(sam)).records).toEqual({ [lou.id]: [1, 2] });
  });
});

describe("quitte ou double", () => {
  const owed = async (p: Person) => (await f.slate(p)).debts[0]!;
  it("efface la dette si celui qui doit gagne", async () => {
    await f.beat(lou, sam, { stake: { euros: 10 } });
    const debt = await owed(sam);
    const id = await f.start(sam, lou, { stake: undefined, double: debt.id });
    expect(await f.find(lou, id)).toMatchObject({ double: true, stake: { euros: 10 } });
    expect(await owed(sam)).toMatchObject({ doubling: true });
    expect((await lou.post(`/debts/${debt.id}/settle`)).status).toBe(409);
    await lou.post(`/bets/${id}/result`, { won: false });
    expect(await f.find(sam, id)).toMatchObject({ state: "won", erased: true });
    expect((await f.slate(sam)).debts).toEqual([]);
  });
  it("double la dette sinon, sans en écrire une deuxième", async () => {
    await f.beat(lou, sam, { stake: { thing: "une pizza" } });
    const id = await f.start(sam, lou, { stake: undefined, double: (await owed(sam)).id, text: "La revanche" });
    await sam.post(`/bets/${id}/result`, { won: false });
    expect((await f.slate(lou)).debts).toMatchObject([{ from: { pseudo: "Sam" }, stake: { thing: "deux pizzas" }, text: "La revanche", bet: id, doubling: false }]);
    expect(await f.find(sam, id)).toMatchObject({ erased: false });
    /* Une pizza ne se double qu'une fois */
    expect((await f.send(sam, lou, { stake: undefined, double: (await owed(sam)).id })).status).toBe(409);
  });
  it("laisse la dette telle quelle si la revanche est refusée, et ne la joue qu'une fois à la fois", async () => {
    await f.beat(lou, sam, { stake: { euros: 20 } });
    const debt = await owed(sam);
    const ask = (from: Person, to: Person) => f.send(from, to, { stake: undefined, double: debt.id });
    expect((await ask(max, lou)).status).toBe(409);
    const { id } = (await ask(sam, lou)).body;
    expect((await ask(lou, sam)).status).toBe(409);
    await lou.post(`/bets/${id}/answer`, { yes: false });
    expect(await owed(sam)).toMatchObject({ stake: { euros: 20 }, doubling: false });
    await sam.post(`/bets/${await f.start(sam, lou, { stake: undefined, double: debt.id })}/result`, { won: false });
    expect(await owed(sam)).toMatchObject({ stake: { euros: 40 } });
    expect((await ask(sam, lou)).status).toBe(409);
    expect((await f.send(sam, lou, { double: debt.id })).status).toBe(400);
  });
  it("double et additionne les choses comme les euros", () => {
    expect([twice({ euros: 20 }), twice({ thing: "un verre" }), twice({ thing: "un ciné" })]).toEqual([{ euros: 40 }, { thing: "deux verres" }, { thing: "deux fois un ciné" }]);
    expect(totalText([{ thing: "une pizza" }, { thing: "deux pizzas" }])).toBe("3\u00a0pizzas");
    expect(canDouble({ stake: { euros: 21 }, state: "open", doubling: false })).toBe(false);
    expect(canDouble({ stake: { euros: 5 }, state: "asked", doubling: false })).toBe(false);
  });
});

describe("le pari de tout le groupe", () => {
  const ask = async (more: object = {}): Promise<string> => (await lou.post<{ id: string }>("/polls", { group: f.group, text: "Il neige avant dimanche", stake: { euros: 5 }, endsOn: inDays(3), yes: true, ...more })).body.id;
  const side = (p: Person, id: string, yes: boolean) => p.post(`/polls/${id}/side`, { yes });
  const tell = (p: Person, id: string, yes: boolean) => p.post(`/polls/${id}/result`, { yes });
  const read = async (p: Person, id: string): Promise<Poll | undefined> => (await f.slate(p)).polls.find((x) => x.id === id);

  it("se joue à plusieurs : les perdants paient, les gagnants se partagent", async () => {
    const id = await ask();
    expect((await side(eve, id, true)).status).toBe(403);
    expect((await tell(lou, id, true)).status).toBe(409);
    await side(sam, id, false);
    await side(max, id, false);
    expect((await side(sam, id, true)).status).toBe(409);
    expect((await read(zoe, id))!.sides.map((x) => [x.pseudo, x.yes])).toEqual([["Lou", true], ["Sam", false], ["Max", false]]);
    await tell(lou, id, true);
    expect(await read(lou, id)).toMatchObject({ state: "on" });
    expect((await side(zoe, id, true)).status).toBe(409);
    expect((await tell(zoe, id, true)).status).toBe(403);
    await tell(sam, id, true);
    expect(await read(lou, id)).toMatchObject({ state: "done", answer: true });
    expect((await f.slate(lou)).debts.map((d) => [d.from.pseudo, d.stake])).toEqual(expect.arrayContaining([["Sam", { euros: 5 }], ["Max", { euros: 5 }]]));
    expect(await read(zoe, id)).toBeUndefined();
    expect(await belt()).toBeUndefined();
  });
  it("tombe à l'eau sans personne en face, ou sans accord", async () => {
    const [alone, tied] = [await ask(), await ask()];
    await side(sam, tied, false);
    await tell(lou, tied, true);
    await tell(sam, tied, false);
    expect((await askResults(f.s.env, Date.now() + 3 * DAY)).length).toBe(0);
    await settleDue(f.s.env, Date.now() + 4 * DAY);
    expect(await read(lou, alone)).toMatchObject({ state: "off" });
    expect(await read(lou, tied)).toMatchObject({ state: "on" });
    await settleDue(f.s.env, Date.now() + 11 * DAY);
    expect(await read(lou, tied)).toMatchObject({ state: "off", answer: null });
    expect((await f.slate(lou)).debts).toEqual([]);
  });
  it("demande le résultat le soir dit, puis suit le plus grand nombre", async () => {
    const id = await ask({ stake: { thing: "une pizza" } });
    await side(sam, id, false);
    expect((await askResults(f.s.env, Date.now() + 3 * DAY)).map((n) => n.to).sort()).toEqual([lou.id, sam.id].sort());
    await tell(sam, id, true);
    const notices = await settleDue(f.s.env, Date.now() + 11 * DAY);
    expect(notices.map((n) => [n.to, n.title])).toEqual([[lou.id, "Gagné !"], [sam.id, "Perdu"]]);
    expect(notices[1]!.body).toContain("une pizza à Lou");
  });
  it("garde le plafond de 50 € face à ceux d'en face", async () => {
    await sam.post("/debts", { with: lou.id, iOwe: true, text: "Un resto", stake: { euros: 46 } });
    const id = await ask();
    expect((await side(sam, id, false)).status).toBe(409);
    expect((await side(sam, id, true)).status).toBe(204);
    expect((await side(max, id, false)).status).toBe(204);
  });
  it("partage en euros entiers, sans rien perdre", () => {
    const debts = shareOut(["a", "b"], ["x", "y", "z"], 5);
    const sum = (key: "from" | "to", who: string): number => debts.filter((d) => d[key] === who).reduce((n, d) => n + d.euros!, 0);
    expect(["a", "b"].map((p) => sum("from", p))).toEqual([5, 5]);
    expect(["x", "y", "z"].map((p) => sum("to", p))).toEqual([4, 3, 3]);
    expect(shareOut(["a", "b", "c"], ["x", "y"], null).map((d) => d.to)).toEqual(["x", "y", "x"]);
  });
});

import { Buffer } from "node:buffer";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Group, Me } from "@shared/api";
import { stakeText, totalText, type Bet, type Slate } from "@shared/bets";
import { askResults, parisDay, remindSaving, settleDue } from "../server/bets";
import { onSchedule } from "../server/index";
import { fromBase64, notify, seal, toBase64 } from "../server/push";
import { key, startServer } from "./server.helpers";

type Server = Awaited<ReturnType<typeof startServer>>;
type Person = ReturnType<Server["browser"]> & { id: string };
const DAY = 86_400_000;
let s: Server;
let lou: Person, sam: Person, max: Person, zoe: Person, eve: Person;

const signUp = async (pseudo: string, code: string, n: number): Promise<Person> => {
  const b = s.browser(`5.0.0.${n}`);
  return Object.assign(b, { id: (await b.post<Me>("/account", { pseudo, key: key(n), code })).body.id });
};
beforeAll(async () => {
  s = await startServer();
  lou = await signUp("Lou", "PREMIER-CODE", 1);
  await lou.post("/groups", { name: "Les potes" });
  const { code } = (await lou.get<Group[]>("/groups")).body[0]!;
  [sam, max, zoe] = [await signUp("Sam", code, 2), await signUp("Max", code, 3), await signUp("Zoe", code, 4)];
  eve = await signUp("Eve", "PREMIER-CODE", 5);
  await eve.post("/groups", { name: "Ailleurs" });
});
afterAll(() => s.stop());

const slate = async (p: Person): Promise<Slate> => (await p.get<Slate>("/bets")).body;
const find = async (p: Person, id: string): Promise<Bet | undefined> => (await slate(p)).bets.find((b) => b.id === id);
const inDays = (n: number): string => parisDay(Date.now() + n * DAY);
const send = (from: Person, to: Person, more: object = {}) => from.post<{ id: string; error: string }>("/bets", { to: to.id, text: "Je cours 10 km", stake: { euros: 5 }, endsOn: inDays(7), ...more });
const start = async (from: Person, to: Person, more: object = {}): Promise<string> => {
  const { id } = (await send(from, to, more)).body;
  expect((await to.post(`/bets/${id}/answer`, { yes: true })).status).toBe(204);
  return id;
};
/** Repart d'une ardoise vide */
const wipe = () => s.DB.batch(["votes", "debts", "bets"].map((t) => s.DB.prepare(`DELETE FROM ${t}`)));

describe("les défis", () => {
  it("se lance, s'accepte, se perd, et s'écrit dans l'ardoise", async () => {
    const { id } = (await send(lou, sam)).body;
    expect(await find(sam, id)).toMatchObject({ state: "sent", fresh: true, from: { pseudo: "Lou" }, stake: { euros: 5 } });
    expect(await find(lou, id)).toMatchObject({ fresh: false });
    expect(await find(max, id)).toBeUndefined();
    await sam.post(`/bets/${id}/answer`, { yes: true });
    expect(await find(lou, id)).toMatchObject({ state: "on", fresh: true });
    await lou.post(`/bets/${id}/seen`);
    expect(await find(lou, id)).toMatchObject({ fresh: false });
    await sam.post(`/bets/${id}/result`, { won: false });
    expect(await find(lou, id)).toMatchObject({ state: "won", winner: lou.id, fresh: true });
    expect((await slate(sam)).debts).toMatchObject([{ from: { pseudo: "Sam" }, to: { pseudo: "Lou" }, stake: { euros: 5 }, text: "Je cours 10 km", state: "open" }]);
    await wipe();
  });
  it("attend l'accord de l'autre quand on dit avoir gagné", async () => {
    const id = await start(lou, sam);
    await lou.post(`/bets/${id}/result`, { won: true });
    expect(await find(sam, id)).toMatchObject({ state: "claimed", claimedBy: lou.id, fresh: true });
    expect((await lou.post(`/bets/${id}/result`, { won: true })).status).toBe(409);
    expect((await slate(sam)).debts).toEqual([]);
    await sam.post(`/bets/${id}/result`, { won: false });
    expect(await find(sam, id)).toMatchObject({ state: "won", winner: lou.id });
    await wipe();
  });
  it("le groupe tranche un désaccord, et seulement lui", async () => {
    const id = await start(lou, sam, { stake: { thing: "une pizza" } });
    await lou.post(`/bets/${id}/result`, { won: true });
    await sam.post(`/bets/${id}/result`, { won: true });
    expect(await find(max, id)).toMatchObject({ state: "vote", fresh: false });
    expect((await lou.post(`/bets/${id}/vote`, { for: lou.id })).status).toBe(403);
    expect((await eve.post(`/bets/${id}/vote`, { for: lou.id })).status).toBe(403);
    expect((await max.post(`/bets/${id}/vote`, { for: eve.id })).status).toBe(409);
    await max.post(`/bets/${id}/vote`, { for: sam.id });
    expect(await find(max, id)).toMatchObject({ state: "vote", votes: { from: 0, to: 1 }, myVote: sam.id });
    await zoe.post(`/bets/${id}/vote`, { for: sam.id });
    expect(await find(lou, id)).toMatchObject({ state: "won", winner: sam.id });
    expect((await slate(lou)).debts).toMatchObject([{ from: { pseudo: "Lou" }, stake: { thing: "une pizza" } }]);
    await wipe();
  });
  it("s'annule à égalité, sans dette", async () => {
    const id = await start(lou, sam);
    await lou.post(`/bets/${id}/result`, { won: true });
    await sam.post(`/bets/${id}/result`, { won: true });
    await max.post(`/bets/${id}/vote`, { for: sam.id });
    await zoe.post(`/bets/${id}/vote`, { for: lou.id });
    expect(await find(lou, id)).toMatchObject({ state: "off", why: "draw" });
    expect((await slate(lou)).debts).toEqual([]);
    await wipe();
  });
  it("se refuse, et se reprend tant que personne n'a répondu", async () => {
    const a = (await send(lou, sam)).body.id;
    expect((await lou.post(`/bets/${a}/answer`, { yes: true })).status).toBe(409);
    await sam.post(`/bets/${a}/answer`, { yes: false });
    expect(await find(lou, a)).toMatchObject({ state: "off", why: "refused" });
    const b = (await send(lou, sam)).body.id;
    await lou.post(`/bets/${b}/answer`, { yes: false });
    expect((await sam.post(`/bets/${b}/answer`, { yes: true })).status).toBe(409);
    const c = await start(lou, sam);
    expect((await lou.post(`/bets/${c}/answer`, { yes: false })).status).toBe(409);
    expect((await max.post(`/bets/${c}/result`, { won: true })).status).toBe(403);
    await wipe();
  });
  it("garde 20 € par pari et 50 € entre deux amis, mais pas pour une pizza", async () => {
    expect((await send(lou, sam, { stake: { euros: 21 } })).status).toBe(400);
    expect((await send(lou, sam, { stake: { euros: 0 } })).status).toBe(400);
    expect((await send(lou, sam, { stake: { euros: 2.5 } })).status).toBe(400);
    await send(lou, sam, { stake: { euros: 20 } });
    await sam.post("/debts", { with: lou.id, iOwe: true, text: "Un resto", stake: { euros: 25 } });
    expect((await send(sam, lou, { stake: { euros: 6 } })).body.error).toContain("50 €");
    expect((await send(sam, lou, { stake: { euros: 5 } })).status).toBe(201);
    expect((await send(sam, lou, { stake: { thing: "une pizza" } })).status).toBe(201);
    expect((await send(sam, max, { stake: { euros: 20 } })).status).toBe(201);
    await wipe();
  });
  it("ne se lance qu'entre gens du même groupe, à une date possible", async () => {
    expect((await send(lou, eve)).status).toBe(403);
    expect((await send(lou, lou)).status).toBe(403);
    expect((await send(lou, sam, { endsOn: inDays(-1) })).status).toBe(400);
    expect((await send(lou, sam, { endsOn: inDays(400) })).status).toBe(400);
    expect((await send(lou, sam, { text: " " })).body.error).toBe("Écris ton pari d'abord");
    expect((await s.browser("5.9").get("/bets")).status).toBe(401);
  });
  it("avance tout seul avec le temps", async () => {
    const [silent, claimed, forgotten] = [(await send(lou, sam)).body.id, await start(lou, sam), await start(lou, sam)];
    await sam.post(`/bets/${claimed}/result`, { won: true });
    await settleDue(s.env, Date.now() + 4 * DAY);
    expect((await find(lou, silent))!.why).toBe("silent");
    expect((await find(lou, claimed))!.state).toBe("claimed");
    expect((await settleDue(s.env, Date.now() + 8 * DAY)).map((n) => [n.to, n.title])).toEqual([[sam.id, "Gagné !"], [lou.id, "Perdu"]]);
    expect(await settleDue(s.env, Date.now() + 8 * DAY)).toEqual([]);
    expect((await find(lou, forgotten))!.state).toBe("on");
    await settleDue(s.env, Date.now() + 40 * DAY);
    expect(await find(lou, forgotten)).toMatchObject({ state: "off", why: "forgotten" });
    await wipe();
  });
  it("demande le résultat le jour dit, puis une seule fois encore", async () => {
    await start(lou, sam);
    expect(await askResults(s.env, Date.now() + 6 * DAY)).toEqual([]);
    expect((await askResults(s.env, Date.now() + 7 * DAY)).map((n) => n.to).sort()).toEqual([lou.id, sam.id].sort());
    expect(await askResults(s.env, Date.now() + 8 * DAY)).toEqual([]);
    expect(await askResults(s.env, Date.now() + 10 * DAY)).toHaveLength(2);
    expect(await askResults(s.env, Date.now() + 20 * DAY)).toEqual([]);
    await wipe();
  });
});

describe("l'ardoise", () => {
  it("écrit tout de suite ce que je dois, et attend l'accord pour ce qu'on me doit", async () => {
    await lou.post("/debts", { with: sam.id, iOwe: true, text: "Le ciné", stake: { euros: 12 } });
    await lou.post("/debts", { with: sam.id, iOwe: false, text: "Le resto", stake: { euros: 30 } });
    const [resto, cine] = (await slate(sam)).debts.sort((a, b) => b.text.localeCompare(a.text));
    expect([resto!.state, cine!.state]).toEqual(["asked", "open"]);
    await lou.post(`/debts/${resto!.id}/accept`);
    expect((await slate(lou)).debts.find((d) => d.id === resto!.id)!.state).toBe("asked");
    await sam.post(`/debts/${resto!.id}/accept`);
    expect((await sam.post(`/debts/${resto!.id}/settle`)).status).toBe(403);
    expect((await max.post(`/debts/${resto!.id}/settle`)).status).toBe(403);
    expect((await lou.post(`/debts/${resto!.id}/settle`)).status).toBe(204);
    expect((await slate(lou)).debts.map((d) => d.text)).toEqual(["Le ciné"]);
    await wipe();
  });
  it("laisse refuser une dette qu'on n'a pas confirmée, et ne la montre à personne d'autre", async () => {
    await lou.post("/debts", { with: sam.id, iOwe: false, text: "Faux", stake: { thing: "un verre" } });
    expect((await slate(max)).debts).toEqual([]);
    expect((await sam.post(`/debts/${(await slate(sam)).debts[0]!.id}/settle`)).status).toBe(204);
    expect((await slate(lou)).debts).toEqual([]);
    expect((await lou.post("/debts", { with: eve.id, iOwe: true, text: "Rien", stake: { euros: 1 } })).status).toBe(403);
  });
  it("additionne sans jamais compenser", () => {
    expect(stakeText({ euros: 5 })).toBe("5\u00a0€");
    expect(totalText([])).toBe("0\u00a0€");
    expect(totalText([{ thing: "une pizza" }])).toBe("une pizza");
    expect(totalText([{ euros: 5 }, { thing: "une pizza" }, { euros: 10 }, { thing: "une pizza" }, { thing: "un verre" }])).toBe("15\u00a0€, 2\u00a0pizzas et un verre");
  });
});

/* ── Les notifications ── */
const ecdh = { name: "ECDH", namedCurve: "P-256" } as const;
async function phone() {
  const pair = (await crypto.subtle.generateKey(ecdh, true, ["deriveBits"])) as CryptoKeyPair;
  const open = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const hkdf = async (salt: BufferSource, secret: BufferSource, info: Uint8Array, n: number) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info: info as BufferSource }, await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]), n * 8));
  const bytes = (...parts: (string | Uint8Array)[]) => new Uint8Array(Buffer.concat(parts.map((p) => Buffer.from(p as string))));
  return {
    p256dh: toBase64(open), auth: toBase64(auth),
    async read(body: Uint8Array): Promise<string> {
      const [salt, theirs] = [body.slice(0, 16), body.slice(21, 86)];
      const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirs, ecdh, false, []) }, pair.privateKey, 256);
      const secret = await hkdf(auth, shared, bytes("WebPush: info\0", open, theirs), 32);
      const aes = await crypto.subtle.importKey("raw", await hkdf(salt, secret, bytes("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["decrypt"]);
      const text = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: await hkdf(salt, secret, bytes("Content-Encoding: nonce\0"), 12) }, aes, body.slice(86)));
      expect(text.at(-1)).toBe(2);
      return new TextDecoder().decode(text.slice(0, -1));
    },
  };
}

describe("les notifications", () => {
  it("chiffre exactement comme l'exemple de la norme", async () => {
    const jwk = (d: string, raw: string): JsonWebKey => ({ kty: "EC", crv: "P-256", d, x: toBase64(fromBase64(raw).slice(1, 33)), y: toBase64(fromBase64(raw).slice(33)) });
    const open = "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
    const own = { publicKey: await crypto.subtle.importKey("raw", fromBase64(open), ecdh, true, []), privateKey: await crypto.subtle.importKey("jwk", jwk("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", open), ecdh, true, ["deriveBits"]) };
    const sealed = await seal("When I grow up, I want to be a watermelon", { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" }, own, fromBase64("DGv6ra1nlYgDCS1FRnbzlw"));
    expect(toBase64(sealed)).toBe("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
  });
  it("prévient pour un défi lancé, accepté, gagné et perdu, et oublie un appareil disparu", async () => {
    const inbox: [string, string][] = [];
    const [a, b] = [await phone(), await phone()];
    const gone = { now: false };
    vi.stubGlobal("fetch", async (url: string, init: { body: Uint8Array; headers: Record<string, string> }) => {
      expect(init.headers.Authorization).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]{86}, k=[\w-]{87}$/);
      inbox.push([url.endsWith("lou") ? "Lou" : "Sam", (JSON.parse(await (url.endsWith("lou") ? a : b).read(init.body)) as { title: string }).title]);
      return new Response(null, { status: gone.now ? 410 : 201 });
    });
    try {
      expect((await lou.get<{ key: string }>("/push/key")).body.key).toBe((await sam.get<{ key: string }>("/push/key")).body.key);
      expect((await lou.post("/push/device", { endpoint: "https://fcm.googleapis.com/fcm/send/lou", p256dh: a.p256dh, auth: a.auth })).status).toBe(204);
      expect((await sam.post("/push/device", { endpoint: "https://web.push.apple.com/sam", p256dh: b.p256dh, auth: b.auth })).status).toBe(204);
      const id = await start(lou, sam);
      await lou.post(`/bets/${id}/result`, { won: true });
      await sam.post(`/bets/${id}/result`, { won: false });
      expect(inbox).toEqual([["Sam", "Lou te défie"], ["Lou", "Sam accepte ton défi"], ["Sam", "Lou dit que tu as perdu"], ["Lou", "Gagné !"]]);
      gone.now = true;
      await notify(s.env, [{ to: lou.id, title: "x", body: "y", open: "defis", tag: "z" }]);
      expect((await s.DB.prepare("SELECT COUNT(*) AS n FROM devices").first<{ n: number }>())!.n).toBe(1);
      await sam.post("/push/device/forget", { endpoint: "https://web.push.apple.com/sam" });
    } finally {
      vi.unstubAllGlobals();
      await wipe();
    }
  });
  it("n'écrit qu'aux services de notification connus", async () => {
    const a = await phone();
    for (const endpoint of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.pirate.test/x", "https://127.0.0.1/x", "https://fcm.googleapis.com:8443/x", "rien"]) expect((await lou.post("/push/device", { endpoint, p256dh: a.p256dh, auth: a.auth })).status).toBe(400);
  });
  it("rappelle le versement le bon jour, une fois, et seulement s'il manque", async () => {
    const at = (day: string): number => Date.parse(`${day}T09:03:00Z`);
    const a = await phone();
    await lou.post("/push/device", { endpoint: "https://fcm.googleapis.com/fcm/send/lou", p256dh: a.p256dh, auth: a.auth });
    expect((await lou.put("/push/reminder", { day: 32, paid: null })).status).toBe(400);
    await lou.put("/push/reminder", { day: 31, paid: "2027-01" });
    await sam.put("/push/reminder", { day: 31, paid: null });
    const who = async (day: string) => (await remindSaving(s.env, at(day))).map((n) => n.to);
    expect(await who("2027-01-31")).toEqual([]);
    expect(await who("2027-02-27")).toEqual([]);
    expect(await who("2027-02-28")).toEqual([lou.id]);
    expect(await who("2027-02-28")).toEqual([]);
    expect(await who("2027-03-30")).toEqual([]);
    vi.stubGlobal("fetch", async () => new Response(null, { status: 201 }));
    await onSchedule(at("2027-03-31"), s.env);
    vi.unstubAllGlobals();
    expect((await s.DB.prepare("SELECT reminded_month FROM users WHERE id = ?").bind(lou.id).first<{ reminded_month: string }>())!.reminded_month).toBe("2027-03");
    await lou.put("/push/reminder", { day: null, paid: null });
    expect(await who("2027-04-30")).toEqual([]);
  });
});

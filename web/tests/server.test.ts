import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AdminUser, BrokerRequest, Group, Me } from "@shared/api";
import { cleanUp } from "../server/index";
import { key, startServer } from "./server.helpers";

type Server = Awaited<ReturnType<typeof startServer>>;
let s: Server;
let alice: ReturnType<Server["browser"]>;
beforeAll(async () => {
  s = await startServer();
  alice = s.browser("9.0.0.1");
  expect((await alice.post("/account", { pseudo: "Alice", key: key(1), code: "premier code" })).status).toBe(201);
});
afterAll(() => s.stop());

const progress = { level: 4, points: 480, achievements: ["pas", "chariot"] };
const newGroup = async (b: typeof alice, name: string): Promise<Group> => {
  const { id } = (await b.post<{ id: string }>("/groups", { name })).body;
  return (await b.get<Group[]>("/groups")).body.find((g) => g.id === id)!;
};
let ip = 0;
const join = async (pseudo: string, code: string, n = 7) => {
  const b = s.browser(`8.0.0.${++ip}`);
  const r = await b.post<Me>("/account", { pseudo, key: key(n), code });
  expect(r.status).toBe(201);
  return Object.assign(b, { id: r.body.id });
};

describe("compte", () => {
  it("le premier inscrit est administrateur, les suivants non", async () => {
    expect((await alice.get<Me>("/me")).body).toMatchObject({ pseudo: "Alice", isAdmin: true, progress: null });
    expect((await (await join("Bob", "PREMIER-CODE")).get<Me>("/me")).body.isAdmin).toBe(false);
  });
  it("refuse sans code valable, sans dire si le pseudo existe", async () => {
    const r = await s.browser("7.1").post<{ error: string }>("/account", { pseudo: "Alice", key: key(2), code: "FAUX-CODE" });
    expect(r).toMatchObject({ status: 403, body: { error: "Ce code d'invitation n'existe pas" } });
  });
  it("refuse un pseudo déjà pris, majuscules ou pas", async () => expect((await s.browser("7.2").post("/account", { pseudo: "ALICE", key: key(2), code: "PREMIER-CODE" })).status).toBe(409));
  it("ne garde ni clé ni jeton en clair", async () => {
    const dump = JSON.stringify([(await s.DB.prepare("SELECT * FROM users").all()).results, (await s.DB.prepare("SELECT * FROM sessions").all()).results]);
    expect(dump).not.toContain(key(1));
    expect(dump).not.toContain(alice.cookie.split("=")[1]);
  });
  it("pose un cookie que la page ne peut pas lire", async () => {
    const r = await s.browser("7.3").post("/session", { pseudo: "alice", key: key(1) });
    expect(r.status).toBe(200);
    expect(r.res.headers.get("set-cookie")).toMatch(/^__Host-session=.*HttpOnly.*Secure.*SameSite=Strict/);
  });
  it("répond pareil à un mauvais mot de passe et à un pseudo inconnu", async () => {
    const [a, b] = await Promise.all([s.browser("7.4").post("/session", { pseudo: "Alice", key: key(9) }), s.browser("7.5").post("/session", { pseudo: "Personne", key: key(9) })]);
    expect(a.status).toBe(401);
    expect(a.body).toEqual(b.body);
  });
  it("bloque après dix essais", async () => {
    await join("Cible", "PREMIER-CODE", 5);
    const b = s.browser("7.6");
    for (let i = 0; i < 10; i++) expect((await b.post("/session", { pseudo: "Cible", key: key(9) })).status).toBe(401);
    expect((await b.post("/session", { pseudo: "Cible", key: key(5) })).status).toBe(429);
  });
  it("refuse une demande venue d'un autre site, ou sans session", async () => {
    const evil = s.browser("7.7", "https://ailleurs.test");
    evil.cookie = alice.cookie;
    expect((await evil.post("/groups", { name: "Piège" })).status).toBe(403);
    expect((await s.browser("7.8", null).post("/session", { pseudo: "Alice", key: key(1) })).status).toBe(403);
    for (const p of ["/me", "/groups", "/admin/users"]) expect((await s.browser().get(p)).status).toBe(401);
    expect((await s.browser().post("/prices/quotes", { instruments: ["crypto:BTC"] })).status).toBe(401);
  });
  it("se déconnecte pour de bon", async () => {
    const b = await join("Partant", "PREMIER-CODE");
    const old = b.cookie;
    expect((await b.del("/session")).status).toBe(204);
    expect(b.cookie).toBe("");
    b.cookie = old;
    expect((await b.get("/me")).status).toBe(401);
  });
  it("change de mot de passe et ferme les autres sessions", async () => {
    const b = await join("Change", "PREMIER-CODE", 11);
    const other = s.browser("7.9");
    await other.post("/session", { pseudo: "Change", key: key(11) });
    expect((await b.post("/account/password", { key: key(99), newKey: key(12) })).status).toBe(403);
    expect((await b.post("/account/password", { key: key(11), newKey: key(12) })).status).toBe(204);
    expect((await b.get("/me")).status).toBe(200);
    expect((await other.get("/me")).status).toBe(401);
    expect((await other.post("/session", { pseudo: "Change", key: key(12) })).status).toBe(200);
  });
  it("retient les courtiers demandés, sans dire par qui", async () => {
    const b = await join("Curieux", "PREMIER-CODE", 31);
    expect((await s.browser().post("/brokers", { name: "Degiro" })).status).toBe(401);
    for (const [who, name] of [[b, "Degiro"], [alice, " degiro "], [b, "Boursorama"]] as const) expect((await who.post("/brokers", { name })).status).toBe(204);
    for (const name of ["", "x", "https://spam.test/abc", "1234", "a".repeat(41)]) expect((await b.post("/brokers", { name })).status).toBe(400);
    expect((await b.get("/brokers")).status).toBe(403);
    expect((await alice.get<BrokerRequest[]>("/brokers")).body).toEqual([{ name: "Degiro", count: 2 }, { name: "Boursorama", count: 1 }]);
    const row = await s.DB.prepare("SELECT * FROM broker_requests LIMIT 1").first();
    expect(Object.keys(row!)).toEqual(["name_key", "name", "count", "asked_at"]);
  });
  it("mot de passe oublié : le code de l'administrateur sert une fois", async () => {
    const b = await join("Oubli", "PREMIER-CODE", 21);
    expect((await b.get("/admin/users")).status).toBe(403);
    expect((await b.post("/admin/reset", { userId: b.id })).status).toBe(403);
    expect((await alice.get<AdminUser[]>("/admin/users")).body.map((u) => u.pseudo)).toContain("Oubli");
    const { code } = (await alice.post<{ code: string }>("/admin/reset", { userId: b.id })).body;
    const lost = s.browser("7.10");
    expect((await lost.post("/reset", { pseudo: "Alice", key: key(22), code })).status).toBe(403);
    expect((await lost.post("/reset", { pseudo: "oubli", key: key(22), code: code.toLowerCase() })).status).toBe(200);
    expect((await lost.post("/reset", { pseudo: "oubli", key: key(23), code })).status).toBe(403);
    expect((await b.get("/me")).status).toBe(401);
  });
});

describe("avancée", () => {
  it("se garde et se relit", async () => {
    expect((await alice.put("/progress", progress)).status).toBe(204);
    expect((await alice.get<Me>("/me")).body.progress).toEqual(progress);
  });
  const look = { name: "Léo", avatar: { teint: 2, coupe: 5 }, worn: ["borne", "pas"], flags: 4, trophies: ["borne"] };
  it("garde le personnage, et une vieille appli ne l'efface pas", async () => {
    expect((await alice.put("/progress", { ...progress, look })).status).toBe(204);
    expect((await alice.get<Me>("/me")).body.progress).toEqual({ ...progress, look });
    await alice.put("/progress", progress);
    expect((await alice.get<Me>("/me")).body.progress).toEqual({ ...progress, look });
  });
  it("case décochée, refuse un drapeau, un trophée ou un objet qui trahit un montant", async () => {
    const hidden = { ...look, flags: null, worn: ["pas"], trophies: [] };
    for (const bad of [{ worn: ["borne"] }, { trophies: ["borne"] }]) expect((await alice.put("/progress", { ...progress, look: { ...hidden, ...bad } })).status).toBe(400);
    expect((await alice.put("/progress", { ...progress, look: hidden })).status).toBe(204);
    expect((await alice.get<Me>("/me")).body.progress!.look).toEqual(hidden);
  });
  it("refuse un nom ou une apparence farfelus", async () => {
    for (const bad of [{ name: "<b>" }, { name: "" }, { name: "x".repeat(15) }, { avatar: { teint: 9999 } }, { avatar: { "a b": 1 } }, { flags: 16 }]) expect((await alice.put("/progress", { ...progress, look: { ...look, ...bad } })).status).toBe(400);
  });
  it("refuse un succès qui trahit un montant", async () => {
    expect((await alice.put("/progress", { ...progress, achievements: ["pas", "casque"] })).status).toBe(400);
  });
  it("ne garde aucun champ en trop", async () => {
    await alice.put("/progress", { ...progress, total: 123456 });
    expect(JSON.stringify((await s.DB.prepare("SELECT * FROM users").all()).results)).not.toContain("123456");
  });
});

describe("groupes", () => {
  it("on s'inscrit avec le code d'un groupe et on y entre", async () => {
    const g = await newGroup(alice, "Les potes");
    expect(g.code).toMatch(/^[A-Z2-9]{8}$/);
    const b = await join("Chloé", `${g.code.slice(0, 4)}-${g.code.slice(4)}`.toLowerCase());
    const mine = (await b.get<Group[]>("/groups")).body;
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ name: "Les potes", isOwner: false });
    expect(mine[0]!.members.map((m) => [m.pseudo, m.isOwner, m.progress?.level ?? null])).toEqual([["Alice", true, 4], ["Chloé", false, null]]);
  });
  it("on ne voit que ses groupes, et on peut en rejoindre plusieurs", async () => {
    const [a, b] = [await newGroup(alice, "Un"), await newGroup(alice, "Deux")];
    const d = await join("David", a.code);
    expect((await d.get<Group[]>("/groups")).body.map((g) => g.name)).toEqual(["Un"]);
    expect((await d.post("/groups/join", { code: b.code })).status).toBe(200);
    expect((await d.post("/groups/join", { code: b.code })).status).toBe(409);
    expect((await d.post("/groups/join", { code: "ZZZZ-ZZZZ" })).status).toBe(404);
    expect((await d.get<Group[]>("/groups")).body.map((g) => g.name)).toEqual(["Un", "Deux"]);
  });
  it("seul le créateur change le code, retire quelqu'un ou supprime", async () => {
    const g = await newGroup(alice, "Fermé");
    const e = await join("Emma", g.code);
    for (const r of [await e.post(`/groups/${g.id}/code`), await e.del(`/groups/${g.id}/members/${e.id}`), await e.del(`/groups/${g.id}`)]) expect(r.status).toBe(403);
    const { code } = (await alice.post<{ code: string }>(`/groups/${g.id}/code`)).body;
    expect((await e.post("/groups/join", { code: g.code })).status).toBe(404);
    expect(code).not.toBe(g.code);
    expect((await alice.del(`/groups/${g.id}/members/${e.id}`)).status).toBe(204);
    expect((await e.get<Group[]>("/groups")).body).toEqual([]);
    expect((await alice.del(`/groups/${g.id}`)).status).toBe(204);
    expect((await alice.get<Group[]>("/groups")).body.some((x) => x.id === g.id)).toBe(false);
  });
  it("quand le créateur part, le plus ancien prend la suite, puis le groupe disparaît", async () => {
    const f = await join("Farid", "PREMIER-CODE");
    const g = await newGroup(f, "Relais");
    const h = await join("Hugo", g.code);
    expect((await f.post(`/groups/${g.id}/leave`)).status).toBe(204);
    expect((await f.get<Group[]>("/groups")).body).toEqual([]);
    expect((await h.get<Group[]>("/groups")).body[0]).toMatchObject({ isOwner: true });
    await h.post(`/groups/${g.id}/leave`);
    expect(await s.DB.prepare("SELECT 1 FROM groups WHERE id = ?").bind(g.id).first()).toBeNull();
  });
  it("supprimer son compte efface tout, sans casser les groupes des autres", async () => {
    const i = await join("Inès", "PREMIER-CODE", 31);
    const [shared, alone] = [await newGroup(i, "Partagé"), await newGroup(i, "Seule")];
    const j = await join("Jules", shared.code);
    expect((await i.post("/account/delete", { key: key(1) })).status).toBe(403);
    expect((await i.post("/account/delete", { key: key(31) })).status).toBe(204);
    const g = (await j.get<Group[]>("/groups")).body;
    expect(g.map((x) => [x.name, x.isOwner, x.members.map((m) => m.pseudo)])).toEqual([["Partagé", true, ["Jules"]]]);
    expect(await s.DB.prepare("SELECT 1 FROM groups WHERE id = ?").bind(alone.id).first()).toBeNull();
    for (const [t, col] of [["users", "id"], ["sessions", "user_id"], ["members", "user_id"]]) expect(await s.DB.prepare(`SELECT 1 FROM ${t} WHERE ${col} = ?`).bind(i.id).first()).toBeNull();
  });
});

it("le ménage retire ce qui est périmé, et rien d'autre", async () => {
  await s.DB.prepare("INSERT INTO sessions VALUES ('vieux', (SELECT id FROM users WHERE pseudo = 'Alice'), 1)").run();
  await cleanUp(s.env);
  expect(await s.DB.prepare("SELECT 1 FROM sessions WHERE token_hash = 'vieux'").first()).toBeNull();
  expect((await alice.get("/me")).status).toBe(200);
});

it("une panne ne montre jamais son détail", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { app } = await import("../server/index");
  const r = await app.request("https://pm.test/api/session", { method: "POST", headers: { origin: "https://pm.test" }, body: JSON.stringify({ pseudo: "Alice", key: key(1) }) }, { DB: { prepare: () => { throw new Error("table secrète"); } } });
  expect(r.status).toBe(500);
  expect(await r.text()).not.toContain("secrète");
  log.mockRestore();
});

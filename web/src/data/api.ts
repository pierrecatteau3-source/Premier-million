import type { AdminUser, ApiError, BrokerRequest, Group, Me, PriceHistory, PriceQuote, PriceRecent, PublicProgress, RateHistory, SearchResult } from "@shared/api";

/** Une réponse du serveur qui n'est pas un succès. status 0 : pas de réseau. */
export class ServerError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method, credentials: "same-origin", ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
  } catch {
    throw new ServerError(0, "Pas de réseau. Tes données restent là, réessaie plus tard.");
  }
  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok || data === null) throw new ServerError(res.ok ? 500 : res.status, (data as ApiError | null)?.error ?? "Le serveur ne répond pas. Réessaie dans un instant.");
  return data as T;
}

export const api = {
  me: () => call<Me>("GET", "/me"),
  signup: (pseudo: string, key: string, code: string) => call<Me>("POST", "/account", { pseudo, key, code }),
  login: (pseudo: string, key: string) => call<Me>("POST", "/session", { pseudo, key }),
  reset: (pseudo: string, key: string, code: string) => call<Me>("POST", "/reset", { pseudo, key, code }),
  logout: () => call<void>("DELETE", "/session"),
  changePassword: (key: string, newKey: string) => call<void>("POST", "/account/password", { key, newKey }),
  deleteAccount: (key: string) => call<void>("POST", "/account/delete", { key }),
  saveProgress: (progress: PublicProgress) => call<void>("PUT", "/progress", progress),

  users: () => call<AdminUser[]>("GET", "/admin/users"),
  resetCode: (userId: string) => call<{ code: string }>("POST", "/admin/reset", { userId }),

  askBroker: (name: string) => call<void>("POST", "/brokers", { name }),
  brokers: () => call<BrokerRequest[]>("GET", "/brokers"),

  groups: () => call<Group[]>("GET", "/groups"),
  createGroup: (name: string) => call<{ id: string }>("POST", "/groups", { name }),
  joinGroup: (code: string) => call<{ id: string }>("POST", "/groups/join", { code }),
  leaveGroup: (id: string) => call<void>("POST", `/groups/${id}/leave`, {}),
  renewCode: (id: string) => call<{ code: string }>("POST", `/groups/${id}/code`, {}),
  removeMember: (id: string, userId: string) => call<void>("DELETE", `/groups/${id}/members/${userId}`),
  deleteGroup: (id: string) => call<void>("DELETE", `/groups/${id}`),

  search: (q: string) => call<SearchResult[]>("POST", "/prices/search", { q }),
  quotes: (instruments: string[]) => call<PriceQuote[]>("POST", "/prices/quotes", { instruments }),
  history: (instrument: string, from: string) => call<PriceHistory>("POST", "/prices/history", { instrument, from }),
  recent: (instrument: string) => call<PriceRecent>("POST", "/prices/recent", { instrument }),
  rates: (currency: string, from: string) => call<RateHistory>("POST", "/prices/rates", { currency, from }),
};
export type Api = typeof api;

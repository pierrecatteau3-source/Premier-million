import { reminderOf } from "@/domain/reminder";
import { api } from "./api";
import { app } from "./app";
import { Store, useStore } from "./store";

/** Les notifications de cet appareil, et le jour où rappeler le versement. */

/** none : cet appareil ne sait pas faire. blocked : refusées dans ses réglages */
export type PushState = "none" | "blocked" | "off" | "on";

/** Le compte qui reçoit les notifications ici, et l'adresse donnée au serveur. */
const MINE = "premier-million:notifications";
const readMine = (): { id: string; endpoint: string } | null => {
  try {
    return JSON.parse(localStorage.getItem(MINE) ?? "null") as { id: string; endpoint: string } | null;
  } catch {
    return null;
  }
};
const bytes = (key: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const worker = async (): Promise<ServiceWorkerRegistration | undefined> => navigator.serviceWorker?.getRegistration();

class Push extends Store<{ state: PushState }> {
  private sending = "";

  constructor() {
    super({ state: "none" });
    app.subscribe(() => this.follow());
  }

  /** Lit ce que l'appareil permet. Une adresse qui a changé est redonnée au serveur. */
  async refresh(): Promise<void> {
    const { me } = app.state;
    if (!me || !("Notification" in window) || !("PushManager" in window)) return this.set({ state: "none" });
    if (Notification.permission === "denied") return this.set({ state: "blocked" });
    const mine = readMine();
    const now = mine?.id === me.id && Notification.permission === "granted" ? await (await worker())?.pushManager.getSubscription() : null;
    this.set({ state: now ? "on" : "off" });
    if (now && now.endpoint !== mine?.endpoint) await this.give(now, me.id).catch(() => undefined);
  }

  /** À appeler depuis un toucher : l'iPhone refuse de poser la question autrement. */
  async enable(): Promise<void> {
    const answer = await Notification.requestPermission();
    const { me } = app.state;
    if (answer !== "granted" || !me) return this.refresh();
    const sw = await worker();
    if (!sw) throw new Error("Rouvre l'appli, puis réessaie.");
    const { key } = await api.pushKey();
    await this.give(await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }), me.id);
    this.set({ state: "on" });
  }

  async disable(): Promise<void> {
    const mine = readMine();
    localStorage.removeItem(MINE);
    if (mine) {
      await api.forgetDevice(mine.endpoint).catch(() => undefined);
      await (await (await worker())?.pushManager.getSubscription())?.unsubscribe();
    }
    await this.refresh();
  }

  private async give(s: PushSubscription, id: string): Promise<void> {
    const { keys } = s.toJSON();
    await api.addDevice(s.endpoint, keys?.p256dh ?? "", keys?.auth ?? "");
    localStorage.setItem(MINE, JSON.stringify({ id, endpoint: s.endpoint }));
  }

  /** Redit le jour du versement au serveur quand il change, et le mois dès qu'un achat est noté. */
  private follow(): void {
    const { phase, me, facts, meta, view } = app.state;
    if (phase !== "ready" || !me) return;
    const reminder = reminderOf(facts, view.ledger.today);
    const sent = `${me.id}:${JSON.stringify(reminder)}`;
    if (sent === this.sending || sent === meta.reminder || (!reminder.day && !meta.reminder)) return;
    this.sending = sent;
    void api.saveReminder(reminder).then(() => { if (app.state.me?.id === me.id) app.setMeta({ reminder: sent }); }).catch(() => undefined).finally(() => setTimeout(() => (this.sending = ""), 60_000));
  }
}

export const push = new Push();
export const usePush = (): PushState => useStore(push).state;

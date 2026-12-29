import type { Group } from "@shared/api";
import { api, ServerError } from "@/data/api";
import { app } from "@/data/app";
import { Store, useStore } from "@/data/store";

interface GroupsState {
  /** null : pas encore reçus */
  list: Group[] | null;
  error: string;
}

/** Les groupes vivent sur le serveur. On garde la dernière réponse le temps que l'appli est ouverte. */
class Groups extends Store<GroupsState> {
  private owner = "";
  private asked = 0;

  constructor() {
    super({ list: null, error: "" });
    app.subscribe(() => {
      const id = app.state.me?.id ?? "";
      if (id === this.owner) return;
      this.owner = id;
      this.asked = 0;
      this.set({ list: null, error: "" });
    });
  }

  /** Relit les groupes, au plus une fois par minute sauf demande. */
  async load(force = false): Promise<void> {
    if (!this.owner || (!force && Date.now() - this.asked < 60_000)) return;
    const { owner } = this;
    this.asked = Date.now();
    try {
      const list = await api.groups();
      if (this.owner === owner) this.set({ list, error: "" });
    } catch (e) {
      this.asked = 0;
      if (this.owner === owner) this.set({ error: e instanceof ServerError ? e.message : "Les groupes ne répondent pas" });
    }
  }
}

export const groups = new Groups();
export const useGroups = (): GroupsState => useStore(groups);

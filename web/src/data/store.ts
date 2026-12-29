import { useSyncExternalStore } from "react";

/** Un état partagé, remplacé d'un bloc à chaque changement. */
export class Store<S extends object> {
  private readonly listeners = new Set<() => void>();
  constructor(public state: S) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  set(patch: Partial<S>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
}

export const useStore = <S extends object>(store: Store<S>): S => useSyncExternalStore(store.subscribe, () => store.state);

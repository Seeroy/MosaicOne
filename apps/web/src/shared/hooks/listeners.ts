export interface Listeners {
  subscribe: (listener: () => void) => () => void;
  emit: () => void;
}

/** For small stores read through useSyncExternalStore */
export function createListeners(): Listeners {
  const all = new Set<() => void>();
  return {
    subscribe(listener) {
      all.add(listener);
      return () => all.delete(listener);
    },
    emit() {
      for (const listener of all) listener();
    },
  };
}

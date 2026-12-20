"use client";

import { useSyncExternalStore } from "react";
import { createListeners } from "./listeners.ts";

/** Per device, kept in the browser */
export function storedChoice(key: string): {
  read(): string | null;
  write(value: string): void;
  use(): string | null;
} {
  const listeners = createListeners();
  const read = (): string | null => window.localStorage.getItem(key);
  return {
    read,
    write(value) {
      window.localStorage.setItem(key, value);
      listeners.emit();
    },
    use: () => useSyncExternalStore(listeners.subscribe, read, () => null),
  };
}

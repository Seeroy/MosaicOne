"use client";

import { useSyncExternalStore } from "react";
import { createListeners } from "../../shared/hooks/listeners.ts";

let open = false;
const listeners = createListeners();

/** Shared so a notice or Cmd+K can open the popover */
export const inbox = {
  isOpen: (): boolean => open,
  set(next: boolean): void {
    if (next === open) return;
    open = next;
    listeners.emit();
  },
};

export const useInboxOpen = (): boolean =>
  useSyncExternalStore(listeners.subscribe, inbox.isOpen, () => false);

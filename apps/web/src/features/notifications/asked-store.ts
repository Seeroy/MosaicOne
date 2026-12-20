"use client";

import type { ModuleDraft } from "@mosaic/api-client";
import { useSyncExternalStore } from "react";
import { createListeners } from "../../shared/hooks/listeners.ts";

let draft: ModuleDraft | null = null;
const listeners = createListeners();

/** Kept in a store because the popover that opened it closes */
export const asked = {
  get: (): ModuleDraft | null => draft,
  set(next: ModuleDraft | null): void {
    draft = next;
    listeners.emit();
  },
};

export const useAsked = (): ModuleDraft | null =>
  useSyncExternalStore(listeners.subscribe, asked.get, () => null);

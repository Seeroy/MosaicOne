"use client";

import { useSyncExternalStore } from "react";
import { createListeners } from "../../shared/hooks/listeners.ts";

const runs = new Map<string, string>();
const listeners = createListeners();

/** For runs started outside the chat, such as "Retry" in the list */
export const startedRuns = {
  put(conversationId: string, runId: string): void {
    runs.set(conversationId, runId);
    listeners.emit();
  },
  drop(conversationId: string): void {
    if (runs.delete(conversationId)) listeners.emit();
  },
};

export const useStartedRun = (conversationId: string): string | null =>
  useSyncExternalStore(
    listeners.subscribe,
    () => runs.get(conversationId) ?? null,
    () => null,
  );

import type { ReactNode } from "react";
import { create } from "zustand";

/** What the stack knows of one open window; its result type lives in the closure that made it */
export interface ModalEntry {
  key: number;
  id: string;
  open: boolean;
  render: (state: { open: boolean; isTop: boolean }) => ReactNode;
  /** closes without a result; runs once however many times it is asked */
  dismiss: () => void;
}

// a window that never reports the end of its exit animation must not stay in the stack for ever
const EXIT_FALLBACK_MS = 1000;

export const useModalStore = create<{ stack: ModalEntry[] }>(() => ({ stack: [] }));

let lastKey = 0;

export function nextModalKey(): number {
  lastKey += 1;
  return lastKey;
}

export function pushModal(entry: ModalEntry): void {
  useModalStore.setState(({ stack }) => ({ stack: [...stack, entry] }));
}

/** Marks a window closed so that it can animate out */
export function hideModal(key: number): void {
  useModalStore.setState(({ stack }) => ({
    stack: stack.map((entry) => (entry.key === key ? { ...entry, open: false } : entry)),
  }));
  setTimeout(() => removeModal(key), EXIT_FALLBACK_MS);
}

export function removeModal(key: number): void {
  const found = useModalStore.getState().stack.find((entry) => entry.key === key);
  if (!found) return;
  if (found.open) found.dismiss();
  useModalStore.setState(({ stack }) => ({ stack: stack.filter((entry) => entry.key !== key) }));
}

export function closeAllModals(): void {
  for (const entry of useModalStore.getState().stack) if (entry.open) entry.dismiss();
}

export function topModalKey(stack: readonly ModalEntry[]): number | null {
  return stack.findLast((entry) => entry.open)?.key ?? null;
}

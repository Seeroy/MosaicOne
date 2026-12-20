import { createListeners } from "../hooks/listeners.ts";

const listeners = createListeners();
let pending: string | null = null;

/** The router has started going somewhere; the bar stays until that address is on the screen */
export function navigationStarted(url: string): void {
  const target = new URL(url, window.location.href);
  const next = target.pathname + target.search;
  pending = next === window.location.pathname + window.location.search ? null : next;
  // called during a router update, where setting state is not allowed
  queueMicrotask(listeners.emit);
}

export function navigationEnded(): void {
  if (pending === null) return;
  pending = null;
  listeners.emit();
}

export const subscribeNavigation = listeners.subscribe;

export const pendingNavigation = (): string | null => pending;

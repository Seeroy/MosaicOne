import type { Icon } from "@phosphor-icons/react";
import type { ComponentType } from "react";
import type { Problem } from "@/shared/api/problem";
import { createListeners } from "../hooks/listeners.ts";

export interface ToastAction {
  label: string;
  icon?: Icon;
  onClick: () => void;
}

export type ToastType = "info" | "success" | "warning" | "error" | "progress";

export interface ToastInput {
  type: ToastType;
  message: string;
  description?: string;
  /** replaces the icon of the type, such as the icon of the module that speaks */
  icon?: ComponentType<{ className?: string }>;
  /** "Undo" and the like: pressing it closes the toast */
  action?: ToastAction;
  /** pressing the words of a toast without a button; the toast closes after */
  onOpen?: () => void;
  /** a failed action: the viewport words it from the error catalog */
  problem?: Problem;
}

export interface Toast extends ToastInput {
  id: number;
  /** how long it stays by itself; null stays until closed */
  duration: number | null;
  /** grows each time the countdown starts over, so the ring restarts with it */
  round: number;
  leaving: boolean;
}

const LIFETIME_MS = 6_000;
// the toast finishes fading before it is taken away
const EXIT_MS = 250;

let toasts: readonly Toast[] = [];
let counter = 0;
const listeners = createListeners();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

const find = (id: number): Toast | undefined => toasts.find((toast) => toast.id === id);

const change = (id: number, patch: Partial<Toast>): void => {
  toasts = toasts.map((toast) => (toast.id === id ? { ...toast, ...patch } : toast));
  listeners.emit();
};

const disarm = (id: number): void => {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
};

const arm = (id: number): void => {
  disarm(id);
  const duration = find(id)?.duration;
  if (duration)
    timers.set(
      id,
      setTimeout(() => toastStore.dismiss(id), duration),
    );
};

/** The same words without a button say nothing new, so the later notice replaces the earlier */
const repeats = (one: ToastInput, other: ToastInput): boolean =>
  !one.action &&
  !one.onOpen &&
  !other.action &&
  !other.onOpen &&
  one.type === other.type &&
  one.message === other.message &&
  one.description === other.description &&
  one.problem?.code === other.problem?.code;

const add = (input: ToastInput, duration: number | null): number => {
  counter += 1;
  const id = counter;
  const kept = toasts.filter((toast) => !repeats(toast, input));
  for (const toast of toasts) if (!kept.includes(toast)) disarm(toast.id);
  toasts = [...kept.slice(-3), { ...input, id, duration, round: 0, leaving: false }];
  arm(id);
  listeners.emit();
  return id;
};

export const toastStore = {
  subscribe: listeners.subscribe,
  snapshot(): readonly Toast[] {
    return toasts;
  },
  push(input: ToastInput): number {
    // errors and unfinished work stay until the owner or the code closes them
    const stays = input.type === "error" || input.type === "progress";
    return add(
      input,
      stays ? null : input.action || input.onOpen ? LIFETIME_MS * 1.5 : LIFETIME_MS,
    );
  },
  /** A toast with an action stays longer */
  show(message: string, action?: ToastAction): number {
    return toastStore.push({ type: "success", message, ...(action && { action }) });
  },
  fail(problem: Problem, action?: ToastAction): number {
    return toastStore.push({ type: "error", message: "", problem, ...(action && { action }) });
  },
  /** Hover or focus keeps the toast */
  hold(id: number): void {
    disarm(id);
  },
  release(id: number): void {
    const toast = find(id);
    if (!toast || toast.leaving) return;
    change(id, { round: toast.round + 1 });
    arm(id);
  },
  dismiss(id: number): void {
    const toast = find(id);
    if (!toast || toast.leaving) return;
    disarm(id);
    change(id, { leaving: true });
    timers.set(
      id,
      setTimeout(() => {
        timers.delete(id);
        toasts = toasts.filter((item) => item.id !== id);
        listeners.emit();
      }, EXIT_MS),
    );
  },
  /** For tests */
  clear(): void {
    for (const toast of toasts) disarm(toast.id);
    toasts = [];
    listeners.emit();
  },
};

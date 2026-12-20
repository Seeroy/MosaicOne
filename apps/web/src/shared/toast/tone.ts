import type { ToastType } from "./toast-store.ts";

/** The colour a kind of notice is tinted with; classes read it from `--tone` */
export const TONE = {
  info: "[--tone:var(--accent)]",
  success: "[--tone:var(--success)]",
  warning: "[--tone:var(--warn)]",
  error: "[--tone:var(--danger)]",
  progress: "[--tone:var(--muted)]",
} as const satisfies Record<ToastType, string>;

import type { Tone } from "@mosaic/renderer";

/** Text colour per tone: up/deg/down are the status trio, mnt a cool accent, acc the amber, mut a quiet grey */
export const TONE_TEXT = {
  up: "text-success",
  deg: "text-warn",
  down: "text-danger",
  mnt: "text-mnt",
  acc: "text-accent-text",
  mut: "text-muted-foreground",
} as const satisfies Record<Tone, string>;

/** Soft fill behind a badge or an icon tile of the tone */
export const TONE_FILL = {
  up: "bg-[color-mix(in_oklab,var(--success)_15%,transparent)]",
  deg: "bg-[color-mix(in_oklab,var(--warn)_15%,transparent)]",
  down: "bg-[color-mix(in_oklab,var(--danger)_15%,transparent)]",
  mnt: "bg-[color-mix(in_oklab,var(--mnt)_15%,transparent)]",
  acc: "bg-accent-soft",
  mut: "bg-surface-warm",
} as const satisfies Record<Tone, string>;

/** Stroke and fill of a chart in the tone, as a CSS colour */
export const TONE_VAR = {
  up: "var(--success)",
  deg: "var(--warn)",
  down: "var(--danger)",
  mnt: "var(--mnt)",
  acc: "var(--accent)",
  mut: "var(--meta)",
} as const satisfies Record<Tone, string>;

import type { ThinkingLevel } from "@mosaic/api-client";
import {
  Brain,
  CellSignalHigh,
  CellSignalLow,
  CellSignalMedium,
  type Icon,
  Prohibit,
  Sparkle,
} from "@phosphor-icons/react";

/** `auto` stores null: the model or the provider decides */
export type ThinkingChoice = "auto" | ThinkingLevel;

export const THINKING_ICONS = {
  auto: Sparkle,
  off: Prohibit,
  on: Brain,
  low: CellSignalLow,
  medium: CellSignalMedium,
  high: CellSignalHigh,
} as const satisfies Record<ThinkingChoice, Icon>;

export const toChoice = (level: ThinkingLevel | null): ThinkingChoice => level ?? "auto";
export const fromChoice = (choice: ThinkingChoice): ThinkingLevel | null =>
  choice === "auto" ? null : choice;

/** Keeps a stored level on offer even if the provider has changed since */
export function thinkingChoices(
  levels: readonly ThinkingLevel[],
  stored: ThinkingLevel | null,
): ThinkingChoice[] {
  const kept = stored !== null && !levels.includes(stored) ? [stored] : [];
  return ["auto", ...levels, ...kept];
}

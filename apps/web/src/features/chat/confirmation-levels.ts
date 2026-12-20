import type { ConfirmationLevel } from "@mosaic/api-client";
import { HandPalm, type Icon, Lightning, WarningOctagon } from "@phosphor-icons/react";

export const LEVELS = ["ask", "auto", "auto_plus"] as const satisfies readonly ConfirmationLevel[];

export const LEVEL_ICON = {
  ask: HandPalm,
  auto: Lightning,
  auto_plus: WarningOctagon,
} as const satisfies Record<ConfirmationLevel, Icon>;

export const LEVEL_TONE = {
  ask: "text-muted-foreground hover:text-foreground",
  auto: "bg-accent-soft text-accent-text font-medium",
  auto_plus: "bg-[color-mix(in_oklab,var(--danger)_15%,transparent)] text-danger font-medium",
} as const satisfies Record<ConfirmationLevel, string>;

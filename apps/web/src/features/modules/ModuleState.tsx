"use client";

import type { ModulePackage } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { Check, Pause, Warning } from "@phosphor-icons/react";

const STATES = {
  active: { icon: Check, tone: "[--tone:var(--success)]" },
  disabled: { icon: Pause, tone: "[--tone:var(--meta)]" },
  error: { icon: Warning, tone: "[--tone:var(--danger)]" },
} as const;

export function ModuleState({ status }: { status: ModulePackage["status"] }) {
  const t = useTranslations("modules.state");
  const known = status === "disabled" || status === "error" ? status : "active";
  const { icon: Mark, tone } = STATES[known];
  return (
    <span
      className={cn(
        tone,
        "inline-flex items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--tone)_14%,transparent)] px-2 py-0.5 text-[11px] font-medium text-(--tone)",
      )}
    >
      <Mark weight="bold" className="size-3" aria-hidden="true" />
      {t(known)}
    </span>
  );
}

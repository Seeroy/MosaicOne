"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import type { Status } from "./audit-view";
import { Check, Info, Warning, X, type Icon } from "@phosphor-icons/react";

const STATUS: Record<Status, { icon: Icon; tone: string }> = {
  done: { icon: Check, tone: "[--tone:var(--success)]" },
  saved: { icon: Check, tone: "[--tone:var(--success)]" },
  system: { icon: Info, tone: "[--tone:var(--tile-tasks)]" },
  undone: { icon: X, tone: "[--tone:var(--meta)]" },
  declined: { icon: X, tone: "[--tone:var(--meta)]" },
  failed: { icon: Warning, tone: "[--tone:var(--danger)]" },
};

export function AuditStatusBadge({ status }: { status: Status }) {
  const t = useTranslations("audit.status");
  const { icon: Mark, tone } = STATUS[status];
  return (
    <span
      className={cn(
        tone,
        "inline-flex items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--tone)_14%,transparent)] px-2 py-0.5 text-[11px] font-medium text-(--tone)",
      )}
    >
      <Mark weight="bold" className="size-3" aria-hidden="true" />
      {t(status)}
    </span>
  );
}

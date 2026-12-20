"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { Warning } from "@phosphor-icons/react";
import type { ReactNode } from "react";

export function WidgetWarn({ children, tone }: { children: ReactNode; tone: "danger" | "warn" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-[11px] font-medium",
        tone === "danger"
          ? "text-danger bg-[color-mix(in_oklab,var(--danger)_14%,transparent)]"
          : "text-accent-text bg-accent-soft",
      )}
    >
      <Warning weight="bold" className="size-3" aria-hidden="true" />
      {children}
    </span>
  );
}

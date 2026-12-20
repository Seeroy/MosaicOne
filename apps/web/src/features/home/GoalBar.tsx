"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { Target } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { Goals } from "./home-model";

const MAX_SEGMENTS = 10;

export function GoalBar({ goals }: { goals: Goals }) {
  const t = useTranslations("home.goals");
  if (goals.total === 0) return null;
  const segments = Math.min(goals.total, MAX_SEGMENTS);
  const filled = Math.round((goals.done / goals.total) * segments);
  return (
    <div className="flex items-center gap-4">
      <p className="flex shrink-0 items-center gap-2 text-sm">
        <Target weight="duotone" className="text-accent-text size-4" aria-hidden="true" />
        <span className="text-muted-foreground">{t("title")}</span>
        <span className="font-mono font-semibold tabular-nums">
          {goals.done}/{goals.total}
        </span>
      </p>
      <div
        role="progressbar"
        aria-label={t("title")}
        aria-valuemin={0}
        aria-valuemax={goals.total}
        aria-valuenow={goals.done}
        className="flex max-w-80 flex-1 gap-1.5"
      >
        {Array.from({ length: segments }, (_, index) => (
          <span
            key={index}
            className={cn("h-2 flex-1 rounded-full", index < filled ? "bg-primary" : "bg-track")}
          />
        ))}
      </div>
    </div>
  );
}

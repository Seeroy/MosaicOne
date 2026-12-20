"use client";

import { getUsageSummaryOptions } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { budgetShare } from "./budget-share.ts";
import { Progress } from "@mosaic/ui/components/ui/progress";

const WARN = 0.8;
const REFRESH_MS = 5 * 60_000;

export function BudgetMeter({
  compact = false,
  onNavigate,
}: {
  compact?: boolean | undefined;
  onNavigate?: (() => void) | undefined;
}) {
  const t = useTranslations("nav");
  const { data } = useQuery({
    ...getUsageSummaryOptions({ query: {} }),
    refetchInterval: REFRESH_MS,
  });
  const found = data ? budgetShare(data) : null;
  if (!found) return null;
  const percent = Math.round(found.share * 100);
  const label = t(`budget.${found.limit}`, { percent });
  return (
    <Link
      href="/settings/usage"
      title={label}
      {...(onNavigate && { onClick: onNavigate })}
      className="hover:bg-surface-warm flex flex-col gap-1.5 rounded-control px-2.5 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className={cn("text-muted-foreground text-xs", compact && "sr-only")}>{label}</span>
      <Progress
        meter
        value={percent}
        label={label}
        indicatorClassName={
          found.share >= 1 ? "bg-danger" : found.share >= WARN ? "bg-warn" : "bg-chart"
        }
      />
    </Link>
  );
}

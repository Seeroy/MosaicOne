"use client";

import type { ArtifactUsage } from "@mosaic/api-client";
import { Progress } from "@mosaic/ui/components/ui/progress";
import { useLocale, useTranslations } from "next-intl";
import { formatBytes } from "./artifact-meta.ts";

export function ArtifactQuota({ usage }: { usage: ArtifactUsage }) {
  const t = useTranslations("artifacts");
  const locale = useLocale();
  const usedPercent =
    usage.quotaBytes > 0 ? Math.min(100, (usage.accountBytes / usage.quotaBytes) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <Progress
        meter
        value={Math.round(usedPercent)}
        label={t("quotaLabel")}
        className="w-40"
        indicatorClassName="bg-chart"
      />
      <span className="text-muted-foreground font-mono text-xs">
        {t("quota", {
          used: formatBytes(usage.accountBytes, locale),
          total: formatBytes(usage.quotaBytes, locale),
        })}
      </span>
      <span className="text-meta font-mono text-xs">{t("count", { count: usage.artifacts })}</span>
    </div>
  );
}

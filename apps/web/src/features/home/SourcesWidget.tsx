"use client";

import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { getUsageBreakdownOptions } from "@mosaic/api-client";
import { ChartReadout } from "@mosaic/ui/components/chart-readout";
import { cn } from "@mosaic/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { TONES, SOURCES } from "./widgets";
import { useRub } from "./useRub";

export function SourcesWidget() {
  const t = useTranslations("home");
  const names = useTranslations("usage.sources");
  const rub = useRub();
  const breakdown = useQuery(getUsageBreakdownOptions({ query: { by: "source", days: 30 } }));
  if (breakdown.error) return <ProblemNotice problem={toProblem(breakdown.error)} />;
  const rows = breakdown.data?.rows ?? [];
  const total = rows.reduce((sum, row) => sum + row.rub, 0);
  if (breakdown.data && rows.length === 0)
    return <p className="text-muted-foreground text-sm">{t("sources.empty")}</p>;
  const shares = rows.map((row, index) => ({
    ...row,
    share: total > 0 ? Math.round((row.rub / total) * 100) : 0,
    tone: TONES[index % TONES.length],
  }));
  const nameOf = (key: string) => {
    const known = SOURCES.find((source) => source === key);
    return known ? names(known) : key;
  };
  return (
    <div className="flex flex-col gap-3">
      <ChartReadout
        label={t("sources.chart")}
        marks={shares.map((row) => ({
          key: row.key,
          said: `${nameOf(row.key)}: ${rub(row.rub)}, ${row.share}%`,
        }))}
        listed={false}
        className="-my-2 py-2"
      >
        <div
          className="bg-track flex h-2.5 gap-0.5 overflow-hidden rounded-full"
          aria-hidden="true"
        >
          {shares.map((row) => (
            <span
              key={row.key}
              data-mark={row.key}
              className={cn("block h-full bg-(--tone)", row.tone)}
              style={{ width: `${row.share}%` }}
            />
          ))}
        </div>
      </ChartReadout>
      <ul className="flex flex-col gap-2.5">
        {shares.map((row) => (
          <li key={row.key} className="flex items-center gap-2.5 text-sm">
            <span
              className={cn("size-2 shrink-0 rounded-full bg-(--tone)", row.tone)}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 truncate">{nameOf(row.key)}</span>
            <span className="text-meta font-mono text-xs">{row.share}%</span>
            <span className="min-w-16 text-right font-mono tabular-nums">{rub(row.rub)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

"use client";

import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { getUsageSummaryOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { DailyChart } from "../usage/DailyChart";
import { useRub } from "./useRub";

export function SpendingWidget() {
  const t = useTranslations("home.spending");
  const rub = useRub();
  const usage = useQuery(getUsageSummaryOptions({ query: { days: 30 } }));
  if (usage.error) return <ProblemNotice problem={toProblem(usage.error)} />;
  if (!usage.data) return <div className="bg-track h-40 animate-pulse rounded-small" />;
  const { days, dailyLimitRub, period } = usage.data;
  return (
    <div className="flex flex-col gap-3">
      <DailyChart
        points={days.map((day) => ({ date: day.date, value: day.rub }))}
        money={rub}
        limit={dailyLimitRub}
      />
      <dl className="border-border flex flex-wrap justify-between gap-x-4 gap-y-1 border-t pt-3 text-xs">
        <div className="flex gap-2">
          <dt className="text-muted-foreground">{t("total")}</dt>
          <dd className="font-mono tabular-nums">{rub(period.rub)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted-foreground">{t("average")}</dt>
          <dd className="font-mono tabular-nums">{rub(period.rub / Math.max(days.length, 1))}</dd>
        </div>
      </dl>
    </div>
  );
}

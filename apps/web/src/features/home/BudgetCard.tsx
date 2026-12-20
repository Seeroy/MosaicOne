"use client";

import { getUsageSummaryOptions } from "@mosaic/api-client";
import { Card } from "@mosaic/ui/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { Progress } from "@mosaic/ui/components/ui/progress";

export function BudgetCard() {
  const t = useTranslations("home.budget");
  const format = useFormatter();
  const summary = useQuery(getUsageSummaryOptions({ query: { days: 30 } }));
  const data = summary.data;
  const rub = (value: number): string =>
    format.number(value, { style: "currency", currency: "RUB", maximumFractionDigits: 0 });
  const limit = data?.periodLimitRub ?? null;
  const share =
    data && limit !== null && limit > 0 ? Math.round((data.period.rub / limit) * 100) : null;
  return (
    <Card variant="warm" className="flex-1 gap-3 p-4 sm:min-h-[220px] sm:p-5">
      <Link
        href="/settings/usage"
        className="focus-visible:ring-ring rounded-control flex flex-1 flex-col gap-2 outline-none focus-visible:ring-2"
      >
        <span className="flex items-center justify-between gap-2 text-base">
          {t("title")}
          <span className="text-meta font-mono text-xs">{t("window")}</span>
        </span>
        {data && (
          <>
            <span className="mt-auto font-mono text-[32px] leading-none font-medium sm:text-[42px] tracking-tight whitespace-nowrap tabular-nums">
              {share === null ? rub(data.period.rub) : `${share}%`}
            </span>
            {share !== null && (
              <Progress
                value={share}
                indicatorClassName={share >= 100 ? "bg-danger" : "bg-primary"}
              />
            )}
            <span className="text-muted-foreground text-[12.5px]">
              {limit === null
                ? t("noLimit")
                : t("of", { spent: rub(data.period.rub), limit: rub(limit) })}
              {data.exhaustedAt &&
                ` · ${t("until", {
                  date: format.dateTime(data.exhaustedAt, { day: "numeric", month: "short" }),
                })}`}
            </span>
          </>
        )}
      </Link>
      <FailureNotice error={summary.error} />
    </Card>
  );
}

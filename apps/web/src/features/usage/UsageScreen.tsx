"use client";

import {
  CalendarBlank,
  CalendarDot,
  CalendarDots,
  Coins,
  CurrencyDollar,
  CurrencyRub,
  DownloadSimple,
} from "@phosphor-icons/react";
import { getUsageBreakdownOptions, getUsageSummaryOptions } from "@mosaic/api-client";
import { RollingNumber } from "@mosaic/ui/components/rolling-number";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { saveBlob } from "@/shared/files/save-blob";
import { Breakdown, DIMENSIONS } from "./Breakdown";
import { BudgetCard } from "./BudgetCard";
import { type Amount, amountIn, type Currency, unitOf, unitSign } from "./currency.ts";
import { DailyChart } from "./DailyChart";
import { ProviderBalances } from "./ProviderBalances";
import { SpendingTargets } from "./SpendingTargets";
import { TopSpenders } from "./TopSpenders";
import { Kpi } from "./Kpi.tsx";

const DAYS = ["7", "30", "90"] as const;
const DAY_ICONS = { "7": CalendarDot, "30": CalendarDots, "90": CalendarBlank } as const;

export function UsageScreen() {
  const t = useTranslations("usage");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const [currency, setCurrency] = useState<Currency>("RUB");
  const [days, setDays] = useState<(typeof DAYS)[number]>("30");

  const unit = unitOf(currency);
  const range = { days: Number(days), ...(unit !== undefined && { unit }) };

  const summary = useQuery({
    ...getUsageSummaryOptions({ query: range }),
    placeholderData: keepPreviousData,
  });
  // every call has a model, so these rows add up to the whole range
  const models = useQuery(getUsageBreakdownOptions({ query: { by: "model", ...range } }));
  const calls = models.data?.rows.reduce((sum, row) => sum + row.calls, 0);
  const tokens = models.data?.rows.reduce((sum, row) => sum + row.tokens, 0);
  const roubles = (value: number): string =>
    format.number(value, {
      style: "currency",
      currency: "RUB",
      maximumFractionDigits: value < 100 ? 2 : 0,
    });
  const inCurrency = (value: number): string => {
    if (unit !== undefined)
      return `${format.number(value, { maximumFractionDigits: 2 })} ${unitSign(unit)}`;
    return currency === "USD"
      ? format.number(value, { style: "currency", currency: "USD", maximumFractionDigits: 2 })
      : roubles(value);
  };
  const money = (amount: Amount): string => inCurrency(amountIn(amount, currency));
  const data = summary.data;
  // without a rate the rouble total is a lower bound, the note says so
  const points =
    data?.days.map((day) => ({ date: day.date, value: amountIn(day, currency) })) ?? [];
  // an unknown rouble price says nothing about a provider unit sum
  const unknown = unit === undefined ? (data?.period.unknown ?? 0) : 0;
  const spent = data ? amountIn(data.period, currency) : 0;
  const forecast =
    data &&
    amountIn(
      {
        rub: data.forecastRub ?? Number.NaN,
        usd: data.forecastUsd ?? Number.NaN,
        billed: data.forecastBilled ?? Number.NaN,
      },
      currency,
    );
  const exportCsv = (): void => {
    const lines = ["date,amount", ...points.map((point) => `${point.date},${point.value}`)];
    saveBlob(new Blob([lines.join("\n")], { type: "text/csv" }), `usage-${days}d.csv`);
  };

  return (
    <SettingsPage
      subtitle={t("subtitle")}
      actions={
        <div className="flex flex-wrap gap-2">
          <Segmented
            label={t("currency")}
            value={currency}
            onChange={setCurrency}
            options={[
              { value: "RUB", label: "RUB", icon: CurrencyRub },
              { value: "USD", label: "USD", icon: CurrencyDollar },
              ...(summary.data?.units ?? []).map((item) => ({
                value: `own:${item}` as const,
                icon: Coins,
                label: t("own", { unit: unitSign(item) }),
              })),
            ]}
          />
          <Button variant="outline" disabled={points.length === 0} onClick={exportCsv}>
            <DownloadSimple weight="duotone" aria-hidden="true" />
            CSV
          </Button>
        </div>
      }
    >
      <FailureNotice error={summary.error} />

      {data && (
        <>
          <BudgetCard
            data={data}
            money={roubles}
            onSaved={() =>
              void queryClient.invalidateQueries({
                queryKey: getUsageSummaryOptions().queryKey.slice(0, 1),
              })
            }
          />
          {data.exhausted && (
            <p role="alert" className="bg-accent-soft rounded-control px-4 py-3 text-sm">
              {t(`exhausted.${data.exhausted}`)}
            </p>
          )}
          <section aria-label={t("kpi.label")} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi
              label={t("kpi.spent")}
              value={<RollingNumber value={spent} format={inCurrency} />}
              hint={t("kpi.todayIs", { value: money(data.today) })}
            />
            <Kpi
              label={t("kpi.calls")}
              value={
                calls === undefined ? (
                  "—"
                ) : (
                  <RollingNumber value={calls} format={(n) => format.number(Math.round(n))} />
                )
              }
              hint={
                calls === undefined
                  ? undefined
                  : t("kpi.perDay", {
                      value: format.number(calls / Number(days), { maximumFractionDigits: 1 }),
                    })
              }
            />
            <Kpi
              label={t("kpi.tokens")}
              value={
                tokens === undefined
                  ? "—"
                  : format.number(tokens, { notation: "compact", maximumFractionDigits: 2 })
              }
              hint={t("kpi.inOut")}
            />
            <Kpi
              label={t("kpi.average")}
              value={calls ? inCurrency(spent / calls) : "—"}
              hint={t("kpi.perCall")}
            />
          </section>
          {unknown > 0 && (
            <p className="text-muted-foreground text-sm">{t("unknown", { count: unknown })}</p>
          )}

          <Card className="gap-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="chart-title" className="text-sm font-semibold">
                {t("chartTitle")}
              </h2>
              <Segmented
                label={t("range")}
                value={days}
                onChange={setDays}
                options={DAYS.map((value) => ({
                  value,
                  icon: DAY_ICONS[value],
                  label: t("daysShort", { count: Number(value) }),
                }))}
              />
            </div>
            <DailyChart
              points={points}
              money={inCurrency}
              limit={currency === "RUB" ? data.dailyLimitRub : null}
            />
            {forecast != null && !Number.isNaN(forecast) && (
              <p className="border-border text-muted-foreground border-t pt-3 text-xs">
                {t("kpi.forecast")}: <span className="font-mono">{inCurrency(forecast)}</span>
              </p>
            )}
          </Card>
        </>
      )}

      <section aria-label={t("byTitle")} className="grid gap-3 md:grid-cols-2">
        {DIMENSIONS.map((by) => (
          <Breakdown key={by} by={by} range={range} money={money} />
        ))}
      </section>

      <TopSpenders range={range} money={money} />

      <SpendingTargets range={range} money={money} roubles={roubles} />

      <ProviderBalances />
    </SettingsPage>
  );
}

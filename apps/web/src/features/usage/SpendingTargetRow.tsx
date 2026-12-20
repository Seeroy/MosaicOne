"use client";

import type { UsageTarget } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { CaretRight, ClockCounterClockwise, Gauge } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { LimitMeter } from "./LimitMeter";
import type { LimitScope } from "./SpendingLimitForm";

export function SpendingTargetRow({
  scope,
  target,
  spent,
  roubles,
  onLimit,
  onCalls,
}: {
  scope: LimitScope;
  target: UsageTarget;
  /** already formatted in the chosen currency */
  spent: string;
  roubles: (value: number) => string;
  onLimit: () => void;
  /** opens the calls behind the row; only modules list them */
  onCalls?: (() => void) | undefined;
}) {
  const t = useTranslations("usage.targets");
  const format = useFormatter();
  const compact = (value: number): string =>
    format.number(value, { notation: "compact", maximumFractionDigits: 1 });
  const meters = [
    target.dailyLimitRub !== null && {
      id: "day",
      used: target.todayRub,
      limit: target.dailyLimitRub,
      label: t("today", {
        spent: roubles(target.todayRub),
        limit: roubles(target.dailyLimitRub),
      }),
    },
    target.periodLimitRub !== null && {
      id: "period",
      used: target.periodRub,
      limit: target.periodLimitRub,
      label: t("inPeriod", {
        spent: roubles(target.periodRub),
        limit: roubles(target.periodLimitRub),
      }),
    },
    target.dailyTokens !== null &&
      target.tokensToday !== null && {
        id: "tokens",
        used: target.tokensToday,
        limit: target.dailyTokens,
        label: t("tokensToday", {
          used: compact(target.tokensToday),
          limit: compact(target.dailyTokens),
        }),
      },
  ].filter((meter) => meter !== false);

  const summary = (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{target.title}</span>
        <span className="text-muted-foreground truncate text-xs">
          {target.moduleName !== null && `${target.moduleName} · `}
          {t("calls", { count: target.calls })}
        </span>
      </span>
      <span className="font-mono text-sm tabular-nums">{spent}</span>
    </>
  );

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center gap-2">
        {onCalls ? (
          <button
            type="button"
            className="hover:bg-accent-soft focus-visible:ring-ring -mx-2 flex min-w-0 flex-1 items-center gap-2 rounded-small px-2 py-1 text-left outline-none focus-visible:ring-2"
            title={t("callsOf", { name: target.title })}
            onClick={onCalls}
          >
            {summary}
            <CaretRight weight="bold" className="text-meta size-3.5" aria-hidden="true" />
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2">{summary}</div>
        )}
        {scope === "automation" && (
          <Button
            variant="ghost"
            size="icon"
            className="size-8 pointer-coarse:size-10"
            aria-label={t("journalOf", { name: target.title })}
            title={t("journal")}
            render={<Link href="/settings/runs?view=schedule" />}
          >
            <ClockCounterClockwise weight="duotone" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="size-8 pointer-coarse:size-10"
          aria-label={t("limitOf", { name: target.title })}
          title={t("limit")}
          onClick={onLimit}
        >
          <Gauge weight="duotone" />
        </Button>
      </div>
      {meters.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {meters.map((meter) => (
            <LimitMeter key={meter.id} label={meter.label} used={meter.used} limit={meter.limit} />
          ))}
        </div>
      )}
    </li>
  );
}

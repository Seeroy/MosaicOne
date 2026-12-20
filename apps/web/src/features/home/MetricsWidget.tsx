"use client";

import { ModuleSlot } from "@/shared/modules/ModuleSlot";
import { getUsageSummaryOptions } from "@mosaic/api-client";
import { Metric } from "@mosaic/ui/components/metric";
import { CalendarBlank, Stack, PencilSimple, Bell, Sparkle } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { GridItem } from "../calendar/calendar-items";
import { useLayers } from "../calendar/useCalendar";
import { useDrafts } from "../drafts/useDrafts";
import { useNotifications } from "../notifications/useNotifications";
import { useRub } from "./useRub";
import type { DayData } from "./widgets";
import { WidgetWarn } from "./WidgetWarn";

const countOf = (list: readonly GridItem[], key: string): number =>
  list.filter((item) => item.source.kind === "layer" && item.source.layer.key === key).length;

/** Only non-empty numbers, AI cost always shown */
export function MetricsWidget({ items, overdue, today }: DayData) {
  const t = useTranslations("home.metrics");
  const rub = useRub();
  const layers = useLayers().data?.layers ?? [];
  const drafts = useDrafts();
  const { unread } = useNotifications();
  const usage = useQuery(getUsageSummaryOptions({ query: { days: 30 } }));
  const events = items.filter((item) => item.source.kind === "event").length;
  const period = usage.data?.period.rub;
  const limit = usage.data?.periodLimitRub ?? null;
  const share =
    period !== undefined && limit !== null && limit > 0 ? Math.round((period / limit) * 100) : null;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] sm:gap-x-0 sm:[&>*]:border-border sm:[&>*]:border-l sm:[&>*]:px-5 sm:[&>*:first-child]:border-l-0 sm:[&>*:first-child]:pl-0">
      <Metric label={t("events")} value={String(events)} color="calendar" icon={CalendarBlank} />
      {layers.map((layer) => {
        const count = countOf(items, layer.key);
        const late = countOf(overdue, layer.key);
        if (count === 0 && late === 0) return null;
        return (
          <Metric
            key={layer.key}
            label={layer.title}
            value={String(count)}
            color={layer.key.split(/[.:]/)[0] ?? "core"}
            icon={Stack}
            note={late > 0 && <WidgetWarn tone="danger">{t("late", { n: late })}</WidgetWarn>}
          />
        );
      })}
      {drafts.drafts.length > 0 && (
        <Metric
          label={t("drafts")}
          value={String(drafts.drafts.length)}
          color="core"
          icon={PencilSimple}
        />
      )}
      {unread > 0 && <Metric label={t("unread")} value={String(unread)} color="core" icon={Bell} />}
      <ModuleSlot slot="home.metrics" props={{ date: today }} className="contents" />
      <Metric
        label={t("aiToday")}
        value={usage.data ? rub(usage.data.today.rub) : "—"}
        color="notes"
        icon={Sparkle}
        note={
          share !== null &&
          (share >= 80 ? (
            <WidgetWarn tone={share >= 100 ? "danger" : "warn"}>
              {t("budget", { share })}
            </WidgetWarn>
          ) : (
            t("budget", { share })
          ))
        }
      />
    </dl>
  );
}

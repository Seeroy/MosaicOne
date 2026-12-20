"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { cn } from "@mosaic/ui/lib/utils";
import { WarningCircle, Check } from "@phosphor-icons/react";
import { useTranslations, useFormatter } from "next-intl";
import Link from "next/link";
import { formatClock, minutesOf } from "../calendar/calendar-dates";
import { isDone } from "../calendar/calendar-items";
import { EventIcons } from "../calendar/EventIcons";
import { useLayerTick, isTickable, LayerTick } from "../calendar/LayerTick";
import type { DayData } from "./widgets";
import { WidgetWarn } from "./WidgetWarn";

export function TodayWidget({ today, now, items, overdue, hour24 }: DayData) {
  const t = useTranslations("home.today");
  const calendar = useTranslations("calendar");
  const format = useFormatter();
  const { toggle, busy } = useLayerTick();
  const rows = [
    ...overdue.map((item) => ({ item, late: true })),
    ...items.map((item) => ({ item, late: false })),
  ];
  if (rows.length === 0) return <p className="text-muted-foreground text-sm">{t("empty")}</p>;
  const doable = rows.filter(({ item }) => isTickable(item));
  const left = doable.filter(({ item }) => !isDone(item)).length;
  const shortDay = (value: string): string =>
    format.dateTime(new Date(`${value.slice(0, 10)}T12:00:00Z`), {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  return (
    <div className="flex flex-col">
      <ul className="flex flex-col">
        {rows.map(({ item, late }) => {
          const source = item.source.kind === "layer" ? item.source : null;
          const done = isDone(item);
          return (
            <li
              key={item.key}
              data-cal={item.color}
              className="border-border flex items-center gap-3 border-t py-2.5 first:border-t-0"
            >
              {late ? (
                <WarningCircle
                  weight="duotone"
                  className="text-danger size-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <span className="mx-1 size-2 shrink-0 rounded-full bg-(--c)" aria-hidden="true" />
              )}
              <Link
                href={`/calendar?view=day&date=${late ? item.start.slice(0, 10) : today}`}
                className="focus-visible:ring-ring rounded-small flex min-w-0 flex-1 flex-col items-start gap-0.5 outline-none focus-visible:ring-2"
              >
                <span
                  className={cn(
                    "flex max-w-full items-center gap-1.5 text-sm font-medium",
                    done && "text-muted-foreground line-through",
                    !late && item.end <= now && !done && "text-muted-foreground",
                  )}
                >
                  <span className="truncate">{item.title}</span>
                  <EventIcons item={item} />
                </span>
                {late ? (
                  <WidgetWarn tone="danger">{t("late", { date: shortDay(item.start) })}</WidgetWarn>
                ) : (
                  source && (
                    <span className="text-muted-foreground text-xs">{source.layer.title}</span>
                  )
                )}
              </Link>
              {!late && (
                <span className="text-meta shrink-0 font-mono text-xs">
                  {item.allDay ? calendar("allDay") : formatClock(minutesOf(item.start), hour24)}
                </span>
              )}
              {source && isTickable(item) && !done ? (
                <Button
                  size="sm"
                  disabled={busy}
                  aria-label={`${t("done")}: ${item.title}`}
                  onClick={() => void toggle(source.layer.key, source.item.id, true)}
                >
                  <Check weight="bold" />
                  <span className="max-sm:sr-only">{t("done")}</span>
                </Button>
              ) : (
                <LayerTick item={item} />
              )}
            </li>
          );
        })}
      </ul>
      {doable.length > 0 && (
        <p className="border-border text-muted-foreground border-t pt-3 text-xs">
          {t("left", { left, total: doable.length })}
        </p>
      )}
    </div>
  );
}

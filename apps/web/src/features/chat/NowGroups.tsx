"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { WarningCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { formatClock, minutesOf } from "../calendar/calendar-dates";
import { isDone, type GridItem } from "../calendar/calendar-items";
import { LayerTick } from "../calendar/LayerTick";
import type { CalendarContext } from "../calendar/useCalendar";
import { useDay } from "../home/useDay";
import { NowHeading } from "./NowHeading";

const PER_GROUP = 5;

export function NowGroups({ context }: { context: CalendarContext }) {
  const t = useTranslations("chat.now");
  const calendar = useTranslations("calendar");
  const day = useDay(context);
  const all = [
    ...day.overdue.map((item) => ({ item, late: true })),
    ...day.items.filter((item) => !isDone(item)).map((item) => ({ item, late: false })),
  ];
  const titleOf = (item: GridItem): string =>
    item.source.kind === "layer" ? item.source.layer.title : t("events");
  const groups = Map.groupBy(all, ({ item }) => titleOf(item));
  if (all.length === 0) return <p className="text-muted-foreground text-sm">{t("free")}</p>;
  return (
    <>
      {[...groups].map(([title, rows]) => (
        <section key={title} className="flex flex-col gap-1">
          <NowHeading title={title} count={rows.length} />
          <ul>
            {rows.slice(0, PER_GROUP).map(({ item, late }) => (
              <li key={item.key} className="border-border flex items-start gap-2 border-t py-2">
                {late ? (
                  <WarningCircle
                    weight="duotone"
                    className="text-danger mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <LayerTick item={item} />
                )}
                <Link
                  href={`/calendar?view=day&date=${item.start.slice(0, 10)}`}
                  className="focus-visible:ring-ring rounded-small flex min-w-0 flex-1 flex-col outline-none focus-visible:ring-2"
                >
                  <span className="truncate text-sm">{item.title}</span>
                  <span className={cn("text-meta font-mono text-xs", late && "text-danger")}>
                    {late
                      ? t("late")
                      : item.allDay
                        ? calendar("allDay")
                        : formatClock(minutesOf(item.start), context.settings.hour24)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

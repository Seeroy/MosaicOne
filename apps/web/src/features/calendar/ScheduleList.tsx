"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { CalendarDots, MapPin } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import {
  addDays,
  daysBetween,
  formatClock,
  formatDay,
  minutesOf,
  SCHEDULE_DAYS,
} from "./calendar-dates";
import { type GridItem, itemsOn, locationOf } from "./calendar-items";
import { eventClass } from "./event-class.ts";
import { EventIcons } from "./EventIcons";
import type { CalendarContext } from "./useCalendar";

/** Empty days in a row collapse into one line */
export function ScheduleList({
  from,
  items,
  context,
  onOpen,
  onOpenDay,
}: {
  from: string;
  items: readonly GridItem[];
  context: CalendarContext;
  onOpen: (item: GridItem) => void;
  onOpenDay: (date: string) => void;
}) {
  const t = useTranslations("calendar");
  const locale = useLocale();
  const { settings, today } = context;

  const days = Array.from({ length: SCHEDULE_DAYS }, (_, index) => addDays(from, index));
  const groups: Array<
    { kind: "day"; date: string; items: GridItem[] } | { kind: "gap"; from: string; count: number }
  > = [];
  for (const date of days) {
    const dayItems = itemsOn(items, date);
    if (dayItems.length > 0) {
      groups.push({ kind: "day", date, items: dayItems });
      continue;
    }
    const last = groups[groups.length - 1];
    if (last?.kind === "gap") last.count += 1;
    else groups.push({ kind: "gap", from: date, count: 1 });
  }

  if (groups.every((group) => group.kind === "gap")) {
    return (
      <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-sm">
        <CalendarDots weight="duotone" className="size-9" aria-hidden="true" />
        <p className="text-foreground font-medium">{t("scheduleEmpty")}</p>
        <p className="max-w-sm">{t("scheduleEmptyHint")}</p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <ol className="flex flex-col">
        {groups.map((group) =>
          group.kind === "gap" ? (
            <li
              key={`gap-${group.from}`}
              className="text-meta border-border border-b px-4 py-2 text-xs"
            >
              {t("scheduleGap", { n: group.count })}
            </li>
          ) : (
            <li key={group.date} className="border-border border-b">
              <button
                type="button"
                onClick={() => onOpenDay(group.date)}
                className="bg-surface-solid/95 hover:bg-surface-warm sticky top-0 z-10 flex w-full items-baseline gap-2 px-4 py-2 text-left backdrop-blur"
              >
                <span
                  className={cn(
                    "font-mono text-sm tabular-nums",
                    group.date === today ? "text-accent-text font-semibold" : "text-foreground",
                  )}
                >
                  {Number(group.date.slice(8, 10))}
                </span>
                <span className="text-muted-foreground text-sm">
                  {group.date === today
                    ? t("today")
                    : daysBetween(today, group.date) === 1
                      ? t("tomorrow")
                      : formatDay(group.date, locale, { weekday: "long", month: "long" })}
                </span>
              </button>
              <ul className="flex flex-col gap-1.5 px-3 pb-3">
                {group.items.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      data-cal={item.color}
                      onClick={() => onOpen(item)}
                      className={cn(
                        eventClass(item, item.end <= `${today}T00:00`),
                        "flex w-full items-center gap-3 px-3 py-2",
                      )}
                    >
                      <span className="text-muted-foreground w-[88px] shrink-0 font-mono text-xs">
                        {item.allDay
                          ? t("allDay")
                          : `${formatClock(minutesOf(item.start), settings.hour24)}–${formatClock(minutesOf(item.end), settings.hour24)}`}
                      </span>
                      <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-medium">
                        <span className="truncate">{item.title}</span>
                        <EventIcons item={item} />
                      </span>
                      {locationOf(item) !== "" && (
                        <span className="text-muted-foreground hidden min-w-0 items-center gap-1 truncate text-xs sm:flex">
                          <MapPin
                            weight="duotone"
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          {locationOf(item)}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ),
        )}
      </ol>
    </div>
  );
}

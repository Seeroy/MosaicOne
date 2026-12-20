"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useRef } from "react";
import { capitalize, densityOf, formatDay, monthGrid, monthsOfYear } from "./calendar-dates";
import { type GridItem, itemsOn } from "./calendar-items";
import type { CalendarContext } from "./useCalendar";
import { useSwipe } from "./useGestures";

export function YearView({
  date,
  items,
  context,
  onOpenDay,
  onOpenMonth,
  onSwipe,
}: {
  date: string;
  items: readonly GridItem[];
  context: CalendarContext;
  onOpenDay: (date: string) => void;
  onOpenMonth: (date: string) => void;
  onSwipe: (direction: 1 | -1) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  useSwipe(root, onSwipe, true);
  const t = useTranslations("calendar.year");
  const locale = useLocale();
  const { settings, today } = context;
  const months = monthsOfYear(date).map((first) => ({
    first,
    weeks: monthGrid(first, { weekStart: settings.weekStart, showWeekends: true }),
  }));

  const counts = useMemo(() => {
    const found = new Map<string, number>();
    for (const first of monthsOfYear(date))
      for (const day of monthGrid(first, { weekStart: 1, showWeekends: true }).flat()) {
        if (day.slice(0, 7) !== first.slice(0, 7)) continue;
        found.set(day, itemsOn(items, day).length);
      }
    return found;
  }, [date, items]);
  const busiest = Math.max(0, ...counts.values());

  return (
    <div ref={root} className="h-full touch-pan-y overflow-y-auto p-3 sm:p-4">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(224px,1fr))] gap-4">
        {months.map(({ first, weeks }) => {
          const month = first.slice(0, 7);
          const name = capitalize(formatDay(first, locale, { month: "long" }));
          return (
            <section key={first} aria-label={name} className="flex flex-col gap-1">
              <button
                type="button"
                aria-label={t("openMonth", { month: name })}
                onClick={() => onOpenMonth(first)}
                className={cn(
                  "hover:bg-surface-warm focus-visible:ring-ring rounded-control self-start px-2 py-0.5 text-sm font-semibold outline-none focus-visible:ring-2",
                  month === today.slice(0, 7) && "text-accent-text",
                )}
              >
                {name}
              </button>
              <div className="text-meta grid grid-cols-7 text-center text-[10px] uppercase">
                {(weeks[0] ?? []).map((day) => (
                  <span key={day}>{formatDay(day, locale, { weekday: "narrow" })}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-px">
                {weeks.flat().map((day) => {
                  if (day.slice(0, 7) !== month) return <span key={day} />;
                  const count = counts.get(day) ?? 0;
                  const share = densityOf(count, busiest);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-label={t("day", {
                        date: formatDay(day, locale, { day: "numeric", month: "long" }),
                        n: count,
                      })}
                      aria-current={day === today ? "date" : undefined}
                      onClick={() => onOpenDay(day)}
                      style={
                        share > 0
                          ? {
                              backgroundColor: `color-mix(in oklab, var(--primary) ${share}%, transparent)`,
                            }
                          : undefined
                      }
                      className={cn(
                        "rounded-small focus-visible:ring-ring hover:ring-border grid aspect-square place-items-center font-mono text-[11px] tabular-nums outline-none hover:ring-1 focus-visible:ring-2",
                        day === today && "ring-primary font-semibold ring-2",
                      )}
                    >
                      {Number(day.slice(8, 10))}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { cn } from "@mosaic/ui/lib/utils";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { addMonths, formatDay, isoWeek, monthGrid, startOfMonth } from "./calendar-dates";

export function MiniCalendar({
  date,
  shown,
  today,
  weekStart,
  weekNumbers,
  onPick,
}: {
  /** the day the screen is on */
  date: string;
  /** the days of the period on screen */
  shown: readonly string[];
  today: string;
  weekStart: 0 | 1 | 6;
  weekNumbers: boolean;
  onPick: (date: string) => void;
}) {
  const t = useTranslations("calendar");
  const locale = useLocale();
  // the mini calendar month can be browsed, and follows the screen once the screen leaves it
  const [seen, setSeen] = useState({ month: startOfMonth(date), from: date });
  const month = seen.from === date ? seen.month : startOfMonth(date);
  const weeks = monthGrid(month, { weekStart, showWeekends: true });
  const go = (months: number): void =>
    setSeen({ month: startOfMonth(addMonths(month, months)), from: date });

  return (
    <div className="flex flex-col gap-1" role="group" aria-label={t("miniCalendar")}>
      <div className="flex items-center justify-between">
        <span className="px-1 text-sm font-medium capitalize">
          {formatDay(month, locale, { month: "long", year: "numeric" }).replace(/\s*г\.$/, "")}
        </span>
        <span className="flex">
          <Button variant="ghost" size="icon-sm" aria-label={t("prevMonth")} onClick={() => go(-1)}>
            <CaretLeft weight="bold" />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={t("nextMonth")} onClick={() => go(1)}>
            <CaretRight weight="bold" />
          </Button>
        </span>
      </div>
      <div
        className="text-meta grid text-center text-[10.5px] uppercase"
        style={{ gridTemplateColumns: `${weekNumbers ? "20px " : ""}repeat(7, minmax(0, 1fr))` }}
      >
        {weekNumbers && <span />}
        {(weeks[0] ?? []).map((day) => (
          <span key={day} className="py-1">
            {formatDay(day, locale, { weekday: "narrow" })}
          </span>
        ))}
      </div>
      {weeks.map((week) => (
        <div
          key={week[0]}
          className="grid"
          style={{ gridTemplateColumns: `${weekNumbers ? "20px " : ""}repeat(7, minmax(0, 1fr))` }}
        >
          {weekNumbers && (
            <span className="text-meta grid place-items-center font-mono text-[10px]">
              {week[0] ? isoWeek(week[0]) : ""}
            </span>
          )}
          {week.map((day) => {
            const inMonth = day.slice(0, 7) === month.slice(0, 7);
            const inView = shown.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-label={formatDay(day, locale, {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
                aria-pressed={day === date}
                onClick={() => onPick(day)}
                className={cn(
                  "focus-visible:ring-ring mx-auto my-px grid size-7 place-items-center rounded-full font-mono text-xs tabular-nums outline-none focus-visible:ring-2 pointer-coarse:size-9",
                  day === today && "bg-primary text-primary-foreground font-semibold",
                  day !== today && inView && "bg-accent-soft text-accent-text",
                  day !== today && !inView && inMonth && "text-foreground hover:bg-surface-warm",
                  day !== today && !inView && !inMonth && "text-meta hover:bg-surface-warm",
                )}
              >
                {Number(day.slice(8, 10))}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

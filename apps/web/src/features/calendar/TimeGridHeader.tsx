"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { formatDay, isoWeek } from "./calendar-dates.ts";
import { GUTTER, ZONE_GUTTER } from "./time-grid-layout.ts";

/** "America/New_York" to "New York" */
const zoneName = (timeZone: string): string =>
  (timeZone.split("/").pop() ?? timeZone).replaceAll("_", " ");

export function TimeGridHeader({
  days,
  today,
  second,
  weekNumbers,
  onOpenDay,
}: {
  days: readonly string[];
  today: string;
  /** the second time zone, when one is shown */
  second: string | null;
  weekNumbers: boolean;
  onOpenDay: (date: string) => void;
}) {
  const t = useTranslations("calendar");
  const locale = useLocale();
  return (
    <div className="border-border flex border-b">
      {second && (
        <div
          title={second}
          className={cn(
            ZONE_GUTTER,
            "text-meta flex items-end justify-center overflow-hidden pb-2 text-[10px]",
          )}
        >
          <span className="truncate">{zoneName(second)}</span>
        </div>
      )}
      <div
        className={cn(GUTTER, "text-meta flex items-end justify-center pb-2 font-mono text-[10px]")}
      >
        {weekNumbers && days[0] ? `${t("weekShort")} ${isoWeek(days[0])}` : ""}
      </div>
      {days.map((date) => {
        const isToday = date === today;
        return (
          <button
            key={date}
            type="button"
            onClick={() => onOpenDay(date)}
            aria-current={isToday ? "date" : undefined}
            className="hover:bg-surface-warm focus-visible:ring-ring flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 outline-none focus-visible:ring-2 focus-visible:ring-inset"
          >
            <span className="text-meta text-[11px] font-medium uppercase">
              {formatDay(date, locale, { weekday: "short" })}
            </span>
            <span
              className={cn(
                "grid size-8 place-items-center rounded-full font-mono text-[15px] tabular-nums",
                isToday ? "bg-primary text-primary-foreground font-semibold" : "text-foreground",
              )}
            >
              {Number(date.slice(8, 10))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

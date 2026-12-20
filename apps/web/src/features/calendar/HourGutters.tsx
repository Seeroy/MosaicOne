"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { formatClock, minutesOf, shiftZone } from "./calendar-dates.ts";
import { GUTTER, ZONE_GUTTER } from "./time-grid-layout.ts";

export function HourGutters({
  hours,
  hourHeight,
  date,
  timeZone,
  second,
  hour24,
}: {
  hours: readonly number[];
  hourHeight: number;
  /** the day the offset of the second zone is taken from */
  date: string;
  timeZone: string;
  second: string | null;
  hour24: boolean;
}) {
  const first = hours[0] ?? 0;
  return (
    <>
      {second && (
        <div className={cn(ZONE_GUTTER, "border-border relative border-r")}>
          {hours.slice(1).map((hour) => (
            <span
              key={hour}
              className="text-meta absolute right-1.5 -translate-y-1/2 font-mono text-[10.5px] opacity-75"
              style={{ top: (hour - first) * hourHeight }}
            >
              {formatClock(
                minutesOf(
                  shiftZone(`${date}T${String(hour).padStart(2, "0")}:00`, timeZone, second),
                ),
                hour24,
              )}
            </span>
          ))}
        </div>
      )}
      <div className={cn(GUTTER, "relative")}>
        {hours.slice(1).map((hour) => (
          <span
            key={hour}
            className="text-meta absolute right-1.5 -translate-y-1/2 font-mono text-[11.5px]"
            style={{ top: (hour - first) * hourHeight }}
          >
            {formatClock(hour * 60, hour24)}
          </span>
        ))}
      </div>
    </>
  );
}

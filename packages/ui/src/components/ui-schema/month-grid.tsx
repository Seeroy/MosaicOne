import type { CalendarMark } from "@mosaic/renderer";
import { Card } from "@mosaic/ui/components/ui/card";
import { cn } from "@mosaic/ui/lib/utils";
import { monthWeeks, weekdayNames } from "./layout.ts";
import type { ScreenParts } from "./screen-parts.ts";
import { TONE_FILL } from "./tone.ts";

export function MonthGrid({
  month,
  items,
  parts,
}: {
  month: string;
  items: readonly CalendarMark[];
  parts: ScreenParts;
}) {
  const title = new Intl.DateTimeFormat(parts.locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
  return (
    <Card className="gap-2 p-3">
      <p className="text-sm font-semibold first-letter:uppercase">{title}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] table-fixed border-collapse text-xs">
          <thead>
            <tr>
              {weekdayNames(parts.locale).map((day) => (
                <th
                  key={day}
                  scope="col"
                  className="text-meta pb-1 text-left font-mono font-normal"
                >
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monthWeeks(month).map((week) => (
              <tr
                key={week.find((day) => day !== null) ?? month}
                className="border-border border-t"
              >
                {week.map((date, index) => (
                  // the place in the week is the identity of an empty cell
                  // oxlint-disable-next-line react/no-array-index-key
                  <td key={date ?? index} className="h-16 p-1 align-top">
                    {date && (
                      <>
                        <time dateTime={date} className="text-muted-foreground tabular-nums">
                          {Number(date.slice(8))}
                        </time>
                        <ul className="mt-0.5 flex flex-col gap-0.5">
                          {items
                            .filter((item) => item.date === date)
                            .map((item, place) => (
                              <li
                                // two marks of a day may carry the same title
                                // oxlint-disable-next-line react/no-array-index-key
                                key={place}
                                title={item.title}
                                className={cn(
                                  "truncate rounded-[6px] px-1 py-px",
                                  TONE_FILL[item.tone ?? "acc"],
                                )}
                              >
                                {item.to ? parts.link(item.title, item.to) : item.title}
                              </li>
                            ))}
                        </ul>
                      </>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

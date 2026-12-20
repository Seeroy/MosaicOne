"use client";

import { useLocale } from "next-intl";
import { formatDay } from "./calendar-dates";
import type { GridItem } from "./calendar-items";
import { EventIcons } from "./EventIcons";
import { eventClass } from "./event-class.ts";

export function TodayItemRows({
  items,
  dated,
  onOpen,
}: {
  items: readonly GridItem[];
  dated: boolean;
  onOpen: (item: GridItem) => void;
}) {
  const locale = useLocale();
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            data-cal={item.color}
            onClick={() => onOpen(item)}
            className={`${eventClass(item, false)} flex w-full min-w-0 items-center gap-2 px-2.5 py-2 text-sm`}
          >
            <span className="truncate font-medium">{item.title}</span>
            <EventIcons item={item} />
            {dated && (
              <span className="text-muted-foreground ml-auto shrink-0 font-mono text-[11px]">
                {formatDay(item.start.slice(0, 10), locale, { day: "numeric", month: "short" })}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

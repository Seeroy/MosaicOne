"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { canMove, type GridItem } from "./calendar-items.ts";
import { covers, type Ghost } from "./drop.ts";
import { eventClass } from "./event-class.ts";
import { EventIcons } from "./EventIcons";
import { GUTTER, ZONE_GUTTER } from "./time-grid-layout.ts";
import type { useGridDrag } from "./useGestures.ts";

export function AllDayRow({
  columns,
  second,
  ghost,
  draggedKey,
  onBegin,
  onKey,
  onOpen,
  onOpenDay,
}: {
  columns: ReadonlyArray<{ date: string; allDay: readonly GridItem[] }>;
  second: string | null;
  ghost: Ghost | null;
  draggedKey: string | undefined;
  onBegin: ReturnType<typeof useGridDrag>["begin"];
  onKey: (event: ReactKeyboardEvent, item: GridItem) => void;
  onOpen: (item: GridItem) => void;
  onOpenDay: (date: string) => void;
}) {
  const t = useTranslations("calendar");
  return (
    <div className="border-border flex border-b">
      {second && <div className={ZONE_GUTTER} />}
      <div className={cn(GUTTER, "text-meta pt-1.5 text-center text-[10px] leading-tight")}>
        {t("allDay")}
      </div>
      {columns.map(({ date, allDay }) => (
        <div
          key={date}
          data-day={date}
          role="presentation"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) onBegin(event, "create", null);
          }}
          className={cn(
            "border-border flex min-h-7 min-w-0 flex-1 flex-col gap-0.5 border-l p-0.5",
            ghost?.allDay && covers(ghost, date) && "bg-accent-soft",
          )}
        >
          {allDay.slice(0, 2).map((item) => (
            <button
              key={item.key}
              type="button"
              data-cal={item.color}
              onClick={() => onOpen(item)}
              onPointerDown={(event) => canMove(item) && onBegin(event, "move", item)}
              onKeyDown={(event) => onKey(event, item)}
              className={cn(
                eventClass(item, false),
                draggedKey === item.key && "opacity-40",
                "flex min-w-0 items-center gap-1 px-1.5 py-0.5 text-xs font-medium",
              )}
            >
              <span className="truncate">{item.title}</span>
              <EventIcons item={item} />
            </button>
          ))}
          {allDay.length > 2 && (
            <button
              type="button"
              onClick={() => onOpenDay(date)}
              className="text-muted-foreground hover:text-foreground px-1 text-left text-[11px]"
            >
              {t("more", { n: allDay.length - 2 })}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

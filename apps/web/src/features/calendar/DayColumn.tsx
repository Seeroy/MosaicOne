"use client";

import { cn } from "@mosaic/ui/lib/utils";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { addDays, formatClock, minutesOf, weekdayOf } from "./calendar-dates.ts";
import { canResize, type GridItem, type layoutColumns } from "./calendar-items.ts";
import { covers, type Ghost, minutesOn, type NewSlot } from "./drop.ts";
import { EventCard } from "./EventCard";
import { GhostBox } from "./GhostBox";
import { snapDown } from "./gestures.ts";
import type { useGridDrag } from "./useGestures.ts";

const MIN_EVENT_HEIGHT = 18;

export function DayColumn({
  date,
  placed,
  overflow,
  nowWall,
  startMin,
  endMin,
  hourHeight,
  step,
  hour24,
  ghost,
  draggedKey,
  onBegin,
  onKey,
  onOpen,
  onCreate,
}: ReturnType<typeof layoutColumns> & {
  date: string;
  /** `YYYY-MM-DDTHH:mm` in the owner's zone */
  nowWall: string;
  startMin: number;
  endMin: number;
  hourHeight: number;
  step: number;
  hour24: boolean;
  ghost: Ghost | null;
  draggedKey: string | undefined;
  onBegin: ReturnType<typeof useGridDrag>["begin"];
  onKey: (event: ReactKeyboardEvent, item: GridItem) => void;
  onOpen: (item: GridItem) => void;
  onCreate: (slot: NewSlot) => void;
}) {
  const isToday = date === nowWall.slice(0, 10);
  const weekend = weekdayOf(date) === 0 || weekdayOf(date) === 6;
  const place = (segment: { startMin: number; endMin: number }) => {
    const from = Math.max(segment.startMin, startMin);
    const to = Math.min(segment.endMin, endMin);
    if (to <= from) return null;
    return {
      top: ((from - startMin) / 60) * hourHeight,
      height: Math.max(MIN_EVENT_HEIGHT, ((to - from) / 60) * hourHeight - 1),
    };
  };
  return (
    <div
      role="presentation"
      data-day={date}
      data-from={startMin}
      data-hour={hourHeight}
      onPointerDown={(event) => onBegin(event, "create", null)}
      className={cn(
        "border-border relative min-w-0 flex-1 cursor-cell border-l [-webkit-touch-callout:none]",
        weekend && "bg-surface-warm/40",
      )}
      style={{
        backgroundImage:
          "linear-gradient(to bottom, var(--border) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--border) 45%, transparent) 1px, transparent 1px)",
        backgroundSize: `100% ${hourHeight}px, 100% ${hourHeight / 2}px`,
      }}
      onClick={(click) => {
        const box = click.currentTarget.getBoundingClientRect();
        const raw = startMin + ((click.clientY - box.top) / hourHeight) * 60;
        // round the click down to the grid step
        const snapped = snapDown(raw, step);
        onCreate({
          date,
          startMin: Math.min(Math.max(snapped, startMin), endMin - step),
        });
      }}
    >
      {placed.map(({ segment, column, columns: count }) => {
        const box = place(segment);
        if (!box) return null;
        return (
          <EventCard
            key={segment.item.key}
            segment={segment}
            top={box.top}
            height={box.height}
            column={column}
            columns={count}
            past={segment.item.end <= nowWall}
            dragged={draggedKey === segment.item.key}
            resizable={canResize(segment.item) && segment.item.end <= `${addDays(date, 1)}T00:00`}
            onGrab={(event, item) => onBegin(event, "move", item)}
            onStretch={(event, item) => onBegin(event, "resize", item)}
            onKey={onKey}
            hour24={hour24}
            onOpen={onOpen}
          />
        );
      })}
      {overflow.map((marker) => {
        const box = place({ startMin: marker.startMin, endMin: marker.startMin + 30 });
        return box ? (
          <span
            key={marker.startMin}
            className="bg-surface-solid text-muted-foreground border-border absolute right-0.5 rounded-full border px-1.5 font-mono text-[10px]"
            style={{ top: box.top }}
          >
            +{marker.count}
          </span>
        ) : null;
      })}
      {ghost && !ghost.allDay && covers(ghost, date) && (
        <GhostBox
          color={ghost.color}
          minutes={minutesOn(ghost, date)}
          place={place}
          label={(minutes) => formatClock(minutes, hour24)}
        />
      )}
      {isToday && minutesOf(nowWall) >= startMin && minutesOf(nowWall) < endMin && (
        <div
          className="pointer-events-none absolute inset-x-0 z-10"
          style={{ top: ((minutesOf(nowWall) - startMin) / 60) * hourHeight }}
        >
          <div className="bg-primary h-0.5" />
          <span className="bg-primary absolute -top-[3px] -left-1 size-2 rounded-full" />
        </div>
      )}
    </div>
  );
}

"use client";

import type { Period } from "@mosaic/calendar/phrase";
import type { GridItem } from "./calendar-items.ts";
import { columnsOf, type View } from "./calendar-dates.ts";
import type { NewSlot } from "./drop.ts";
import type { DragKind, Span } from "./gestures.ts";
import { MonthGrid } from "./MonthGrid";
import { ScheduleList } from "./ScheduleList";
import { TimeGrid } from "./TimeGrid";
import type { CalendarContext } from "./useCalendar.ts";
import { YearView } from "./YearView";

export function CalendarView({
  view,
  date,
  items,
  context,
  onView,
  onPeriod,
  onCreate,
  onOpen,
  onOpenDay,
  onReschedule,
  onDelete,
  onStep,
}: {
  view: View;
  date: string;
  items: readonly GridItem[];
  context: CalendarContext;
  onView: (view: View) => void;
  onPeriod: (period: Period) => void;
  onCreate: (slot: NewSlot) => void;
  onOpen: (item: GridItem) => void;
  onOpenDay: (day: string) => void;
  onReschedule: (item: GridItem, span: Span, kind: DragKind) => void;
  onDelete: (item: GridItem) => void;
  onStep: (direction: 1 | -1) => void;
}) {
  if (view === "year") {
    return (
      <YearView
        date={date}
        items={items}
        context={context}
        onOpenDay={onOpenDay}
        onOpenMonth={(month) => onPeriod({ view: "month", date: month })}
        onSwipe={onStep}
      />
    );
  }
  if (view === "month") {
    return (
      <MonthGrid
        date={date}
        items={items}
        context={context}
        onCreate={onCreate}
        onOpen={onOpen}
        onOpenDay={onOpenDay}
        onReschedule={onReschedule}
        onDelete={onDelete}
        onSwipe={onStep}
        onZoomIn={() => onView("week")}
      />
    );
  }
  if (view === "schedule") {
    return (
      <ScheduleList
        from={date}
        items={items}
        context={context}
        onOpen={onOpen}
        onOpenDay={onOpenDay}
      />
    );
  }
  return (
    <TimeGrid
      days={columnsOf(view, date, context.settings)}
      items={items}
      context={context}
      onCreate={onCreate}
      onOpen={onOpen}
      onOpenDay={onOpenDay}
      onReschedule={onReschedule}
      onDelete={onDelete}
      onSwipe={onStep}
      onZoomOut={() => onView("month")}
    />
  );
}

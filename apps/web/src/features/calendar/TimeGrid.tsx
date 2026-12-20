"use client";

import {
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AllDayRow } from "./AllDayRow";
import { minutesOf, wallOf } from "./calendar-dates.ts";
import {
  canMove,
  canResize,
  eventOf,
  type GridItem,
  itemsOn,
  layoutColumns,
  segmentsOn,
} from "./calendar-items.ts";
import { DayColumn } from "./DayColumn";
import { ghostOf, type NewSlot, nudgeOf, slotOf, spanOf } from "./drop.ts";
import { type DragKind, HOUR_MIN, type Span, zoomedHour } from "./gestures.ts";
import { HourGutters } from "./HourGutters";
import { TimeGridHeader } from "./TimeGridHeader";
import type { CalendarContext } from "./useCalendar.ts";
import { useGridDrag, usePinch, useSwipe } from "./useGestures.ts";

const HOUR_HEIGHT = { compact: 40, normal: 52, comfortable: 64 } as const;

export function TimeGrid({
  days,
  items,
  context,
  onCreate,
  onOpen,
  onOpenDay,
  onReschedule,
  onDelete,
  onSwipe,
  onZoomOut,
}: {
  days: readonly string[];
  items: readonly GridItem[];
  context: CalendarContext;
  onCreate: (slot: NewSlot) => void;
  onOpen: (item: GridItem) => void;
  onReschedule: (item: GridItem, span: Span, kind: DragKind) => void;
  onDelete: (item: GridItem) => void;
  onSwipe: (direction: 1 | -1) => void;
  /** a pinch past the smallest hour asks for the month */
  onZoomOut: () => void;
  onOpenDay: (date: string) => void;
}) {
  const { settings, timeZone } = context;
  const [zoomed, setZoomed] = useState<number | null>(null);
  const hourHeight = zoomed ?? HOUR_HEIGHT[settings.density];
  const startMin = settings.dayStartHour * 60;
  const endMin = settings.dayEndHour * 60;
  const hours = Array.from(
    { length: settings.dayEndHour - settings.dayStartHour },
    (_, index) => settings.dayStartHour + index,
  );
  const scroller = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const step = settings.snapMinutes;

  const { drag, begin } = useGridDrag((done) => {
    if (done.kind === "create") {
      const slot = slotOf(done, step);
      if (slot) onCreate(slot);
      return;
    }
    const span = spanOf(done, step, items);
    if (span && done.item) onReschedule(done.item, span, done.kind);
  });
  useSwipe(root, onSwipe, drag === null);
  usePinch(root, (factor) => {
    const next = zoomedHour(hourHeight, factor);
    if (next.out && hourHeight <= HOUR_MIN) onZoomOut();
    else setZoomed(next.height);
  });

  // keeps the "now" line moving on a grid left open
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const nowWall = wallOf(now, timeZone);
  const today = nowWall.slice(0, 10);

  // scroll to the hour before now, so the day does not start at midnight
  const showsToday = days.includes(today);
  useEffect(() => {
    const target = showsToday ? Math.max(startMin, minutesOf(nowWall) - 60) : startMin;
    scroller.current?.scrollTo({ top: ((target - startMin) / 60) * hourHeight });
    // only when the period changes, not on every tick of the clock
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0], hourHeight, startMin, showsToday]);

  const columns = useMemo(
    () =>
      days.map((date) => {
        const segments = segmentsOn(items, date);
        return {
          date,
          allDay: itemsOn(items, date).filter((item) => item.allDay),
          ...layoutColumns(segments),
        };
      }),
    [days, items],
  );
  const gridHeight = hours.length * hourHeight;

  // keys on a focused item: Delete removes, Alt+arrows move, Alt+Shift+arrows resize
  const onItemKey = (event: ReactKeyboardEvent, item: GridItem): void => {
    if ((event.key === "Delete" || event.key === "Backspace") && eventOf(item)) {
      event.preventDefault();
      onDelete(item);
      return;
    }
    const nudge = event.altKey ? nudgeOf(item, event.key, event.shiftKey, step) : null;
    if (!nudge) return;
    event.preventDefault();
    if (nudge.kind === "resize" ? canResize(item) : canMove(item))
      onReschedule(item, nudge.span, nudge.kind);
  };

  // preview of the current drag
  const ghost = drag ? ghostOf(drag, step, items) : null;
  const second = settings.secondTimeZone === timeZone ? null : settings.secondTimeZone;
  return (
    <div ref={root} className="flex h-full min-h-0 touch-pan-y flex-col select-none">
      <TimeGridHeader
        days={days}
        today={today}
        second={second}
        weekNumbers={settings.weekNumbers}
        onOpenDay={onOpenDay}
      />

      {columns.some((column) => column.allDay.length > 0) && (
        <AllDayRow
          columns={columns}
          second={second}
          ghost={ghost}
          draggedKey={drag?.item?.key}
          onBegin={begin}
          onKey={onItemKey}
          onOpen={onOpen}
          onOpenDay={onOpenDay}
        />
      )}

      <div ref={scroller} className="min-h-0 flex-1 touch-pan-y overflow-y-auto">
        <div className="relative flex" style={{ height: gridHeight }}>
          <HourGutters
            hours={hours}
            hourHeight={hourHeight}
            date={days[0] ?? today}
            timeZone={timeZone}
            second={second}
            hour24={settings.hour24}
          />
          {columns.map(({ date, placed, overflow }) => (
            <DayColumn
              key={date}
              date={date}
              placed={placed}
              overflow={overflow}
              nowWall={nowWall}
              startMin={startMin}
              endMin={endMin}
              hourHeight={hourHeight}
              step={step}
              hour24={settings.hour24}
              ghost={ghost}
              draggedKey={drag?.item?.key}
              onBegin={begin}
              onKey={onItemKey}
              onOpen={onOpen}
              onCreate={onCreate}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

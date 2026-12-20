"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { useRef } from "react";
import { formatDay, isoWeek, monthGrid } from "./calendar-dates";
import { canMove, type GridItem, itemsOn } from "./calendar-items";
import { covers, ghostOf, type NewSlot, nudgeOf, slotOf, spanOf } from "./drop";
import type { DragKind, Span } from "./gestures";
import { eventClass } from "./event-class.ts";
import { EventIcons } from "./EventIcons";
import type { CalendarContext } from "./useCalendar";
import { useGridDrag, usePinch, useSwipe } from "./useGestures";

const CHIPS = 3;

export function MonthGrid({
  date,
  items,
  context,
  onCreate,
  onOpen,
  onOpenDay,
  onReschedule,
  onDelete,
  onSwipe,
  onZoomIn,
}: {
  date: string;
  items: readonly GridItem[];
  context: CalendarContext;
  onCreate: (slot: NewSlot) => void;
  onOpen: (item: GridItem) => void;
  onOpenDay: (date: string) => void;
  onReschedule: (item: GridItem, span: Span, kind: DragKind) => void;
  onDelete: (item: GridItem) => void;
  onSwipe: (direction: 1 | -1) => void;
  /** a pinch outwards asks for the week */
  onZoomIn: () => void;
}) {
  const t = useTranslations("calendar");
  const locale = useLocale();
  const { settings, today } = context;
  const weeks = monthGrid(date, settings);
  const month = date.slice(0, 7);
  const columns = weeks[0]?.length ?? 7;
  const step = settings.snapMinutes;
  const root = useRef<HTMLDivElement>(null);
  const spread = useRef(1);

  const { drag, begin } = useGridDrag((done) => {
    if (done.kind === "create") {
      const slot = slotOf(done, step);
      if (slot) onCreate(slot);
      return;
    }
    const span = spanOf(done, step, items);
    if (span && done.item) onReschedule(done.item, span, done.kind);
  });
  const ghost = drag ? ghostOf(drag, step, items) : null;
  useSwipe(root, onSwipe, drag === null);
  usePinch(root, (factor) => {
    spread.current = Math.max(1, spread.current * factor);
    if (spread.current < 1.3) return;
    spread.current = 1;
    onZoomIn();
  });

  return (
    <div ref={root} className="flex h-full min-h-0 touch-pan-y flex-col select-none">
      <div
        className="border-border grid border-b"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {(weeks[0] ?? []).map((day) => (
          <div key={day} className="text-meta py-2 text-center text-[11px] font-medium uppercase">
            {formatDay(day, locale, { weekday: "short" })}
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-rows-6">
        {weeks.map((week) => (
          <div
            key={week[0]}
            className="border-border grid min-h-0 border-b last:border-b-0"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {week.map((day) => {
              const dayItems = itemsOn(items, day);
              const inMonth = day.slice(0, 7) === month;
              const isToday = day === today;
              return (
                <div
                  key={day}
                  role="presentation"
                  data-day={day}
                  onPointerDown={(event) => begin(event, "create", null)}
                  onClick={() => onCreate({ date: day, startMin: null })}
                  className={cn(
                    "border-border hover:bg-surface-warm/50 flex min-h-0 cursor-cell flex-col gap-0.5 overflow-hidden border-l p-1 first:border-l-0",
                    !inMonth && "bg-surface-warm/40",
                    ghost && covers(ghost, day) && "bg-accent-soft",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      aria-label={formatDay(day, locale, { day: "numeric", month: "long" })}
                      aria-current={isToday ? "date" : undefined}
                      onClick={(click) => {
                        click.stopPropagation();
                        onOpenDay(day);
                      }}
                      className={cn(
                        "focus-visible:ring-ring grid size-6 place-items-center rounded-full font-mono text-xs tabular-nums outline-none focus-visible:ring-2",
                        isToday
                          ? "bg-primary text-primary-foreground font-semibold"
                          : inMonth
                            ? "text-foreground hover:bg-surface-warm"
                            : "text-meta hover:bg-surface-warm",
                      )}
                    >
                      {Number(day.slice(8, 10))}
                    </button>
                    {settings.weekNumbers && day === week[0] && (
                      <span className="text-meta font-mono text-[10px]">{isoWeek(day)}</span>
                    )}
                  </div>
                  <div className="hidden min-h-0 flex-col gap-0.5 sm:flex">
                    {dayItems.slice(0, CHIPS).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        data-cal={item.color}
                        onClick={(click) => {
                          click.stopPropagation();
                          onOpen(item);
                        }}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          if (canMove(item)) begin(event, "move", item);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Delete" || event.key === "Backspace") {
                            event.preventDefault();
                            onDelete(item);
                            return;
                          }
                          const nudge = event.altKey
                            ? nudgeOf({ ...item, allDay: true }, event.key, false, step)
                            : null;
                          if (!nudge || !canMove(item)) return;
                          event.preventDefault();
                          onReschedule(item, nudge.span, "move");
                        }}
                        className={cn(
                          eventClass(item, false),
                          drag?.item?.key === item.key && "opacity-40",
                          "flex min-w-0 items-center gap-1 px-1.5 py-px text-[11.5px] font-medium",
                        )}
                      >
                        <span className="truncate">{item.title}</span>
                        <EventIcons item={item} />
                      </button>
                    ))}
                    {dayItems.length > CHIPS && (
                      <button
                        type="button"
                        onClick={(click) => {
                          click.stopPropagation();
                          onOpenDay(day);
                        }}
                        className="text-muted-foreground hover:text-foreground px-1 text-left text-[11px]"
                      >
                        {t("more", { n: dayItems.length - CHIPS })}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-0.5 sm:hidden" aria-hidden="true">
                    {dayItems.slice(0, 4).map((item) => (
                      <span
                        key={item.key}
                        data-cal={item.color}
                        className="size-1.5 rounded-full bg-(--c)"
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

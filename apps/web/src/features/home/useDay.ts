"use client";

import { useEffect, useState } from "react";
import { addDays, wallOf } from "@/features/calendar/calendar-dates";
import { itemsOn } from "@/features/calendar/calendar-items";
import { OVERDUE_DAYS, overdueOn } from "@/features/calendar/today";
import { type CalendarContext, useCalendars, useGridItems } from "@/features/calendar/useCalendar";

export function useDay(context: CalendarContext) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const wall = wallOf(now, context.timeZone);
  const today = wall.slice(0, 10);
  const calendars = useCalendars();
  const list = calendars.data?.calendars ?? [];
  const day = useGridItems({ from: today, to: today }, context, list);
  const past = useGridItems(
    { from: addDays(today, -OVERDUE_DAYS), to: addDays(today, -1) },
    context,
    list,
  );
  return {
    now: wall,
    today,
    items: itemsOn(day.items, today),
    overdue: overdueOn(past.items, today),
    failed: day.failed,
    error: day.error ?? past.error ?? calendars.error,
  };
}

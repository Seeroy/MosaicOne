/** A period as a list of days with what happens on each: what a chat shows instead of a grid */

import { addDays, dateOf, timeOf } from "./local.ts";
import type { PhraseView } from "./phrase.ts";

export interface AgendaRange {
  from: string;
  /** the last day, inclusive */
  to: string;
  /** a day inside the period before and inside the one after */
  previous: string;
  next: string;
}

/** A button a layer put on its item: a tool of its module */
export interface AgendaAction {
  label: string;
  tool: string;
  input?: Record<string, unknown> | undefined;
}

export interface AgendaItem {
  actions?: readonly AgendaAction[] | undefined;
  title: string;
  location: string;
  allDay: boolean;
  /** `YYYY-MM-DDTHH:mm` on the owner's wall clock; for an all-day item `YYYY-MM-DD`, the end inclusive */
  start: string;
  end: string;
  done: boolean;
}

export interface AgendaEntry {
  actions?: readonly AgendaAction[] | undefined;
  /** `HH:mm` within the day, null for what takes the whole of it */
  start: string | null;
  end: string | null;
  title: string;
  location: string;
  done: boolean;
}

export interface AgendaDay {
  date: string;
  entries: AgendaEntry[];
}

const dayAt = (date: string, days: number): string => dateOf(addDays(`${date}T00:00`, days));

const monthAt = (date: string, months: number): string => {
  const [year = 1970, month = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10);
};

const span = (from: string, length: number): AgendaRange => ({
  from,
  to: dayAt(from, length - 1),
  previous: dayAt(from, -length),
  next: dayAt(from, length),
});

/** `weekStart` is 0 for Sunday, as in the settings of the calendar */
export function agendaRange(view: PhraseView, date: string, weekStart: number): AgendaRange {
  switch (view) {
    case "day":
      return span(date, 1);
    case "threeDays":
      return span(date, 3);
    case "week": {
      const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
      return span(dayAt(date, -((weekday - weekStart + 7) % 7)), 7);
    }
    case "month":
      return {
        from: monthAt(date, 0),
        to: dayAt(monthAt(date, 1), -1),
        previous: monthAt(date, -1),
        next: monthAt(date, 1),
      };
    case "year": {
      const year = Number(date.slice(0, 4));
      return {
        from: `${year}-01-01`,
        to: `${year}-12-31`,
        previous: `${year - 1}-01-01`,
        next: `${year + 1}-01-01`,
      };
    }
    default:
      return view satisfies never;
  }
}

function entryOn(item: AgendaItem, date: string): AgendaEntry | null {
  const base = {
    title: item.title,
    location: item.location,
    done: item.done,
    ...(item.actions && { actions: item.actions }),
  };
  if (item.allDay)
    return item.start.slice(0, 10) <= date && date <= item.end.slice(0, 10)
      ? { ...base, start: null, end: null }
      : null;
  const midnight = `${date}T00:00`;
  const after = addDays(midnight, 1);
  // a point in time still belongs to the day it falls on
  const ends = item.end > item.start ? item.end : item.start;
  if (item.start >= after || (ends <= midnight && item.start < midnight)) return null;
  const startsBefore = item.start < midnight;
  const endsAfter = ends > after;
  if (startsBefore && ends >= after) return { ...base, start: null, end: null };
  return {
    ...base,
    start: startsBefore ? "00:00" : timeOf(item.start),
    end: endsAfter || ends === after ? "24:00" : timeOf(ends),
  };
}

/** The days of a period that have something on them: all-day items first, then by the clock */
export function agendaDays(
  range: Pick<AgendaRange, "from" | "to">,
  items: readonly AgendaItem[],
): AgendaDay[] {
  const days: AgendaDay[] = [];
  for (let date = range.from; date <= range.to; date = dayAt(date, 1)) {
    const entries = items
      .flatMap((item) => entryOn(item, date) ?? [])
      .toSorted(
        (a, b) => (a.start ?? "").localeCompare(b.start ?? "") || a.title.localeCompare(b.title),
      );
    if (entries.length > 0) days.push({ date, entries });
  }
  return days;
}

import { addDays, dateOf } from "./local.ts";
import type { Occurrence } from "./expand.ts";

/** An occurrence as the outside sees it: all-day events by dates with the last day inclusive */
export interface OccurrenceView {
  key: string;
  eventId: string;
  calendarId: string;
  title: string;
  notes: string;
  location: string;
  allDay: boolean;
  /** `YYYY-MM-DDTHH:mm` on the wall clock of `timeZone`, or `YYYY-MM-DD` for an all-day event */
  start: string;
  end: string;
  timeZone: string;
  startsAt: Date;
  endsAt: Date;
  recurring: boolean;
  recurrenceId: string | null;
  modified: boolean;
  busy: boolean;
  reminders: number[];
  ref: { type: string; id: string } | null;
}

export function occurrenceView(item: Occurrence): OccurrenceView {
  return {
    key: item.key,
    eventId: item.eventId,
    calendarId: item.calendarId,
    title: item.title,
    notes: item.notes,
    location: item.location,
    allDay: item.allDay,
    start: item.allDay ? dateOf(item.startLocal) : item.startLocal,
    end: item.allDay ? dateOf(addDays(item.endLocal, -1)) : item.endLocal,
    timeZone: item.timeZone,
    startsAt: item.startsAt,
    endsAt: item.endsAt,
    recurring: item.recurring,
    recurrenceId: item.recurrenceId,
    modified: item.modified,
    busy: item.busy,
    reminders: [...item.reminders],
    ref: item.ref,
  };
}

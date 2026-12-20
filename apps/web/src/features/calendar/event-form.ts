import type { Calendar, CalendarEvent, CalendarOccurrence } from "@mosaic/api-client";
import { addMinutes, diffMinutes, formatClock } from "./calendar-dates.ts";
import type { NewSlot } from "./drop.ts";
import { ALL_DAY_REMINDERS, NO_REPEAT, parseRule, type Repeat } from "./repeat.ts";
import type { CalendarContext } from "./useCalendar.ts";

export type EventDialogTarget =
  | ({ mode: "create" } & NewSlot)
  | { mode: "edit"; occurrence: CalendarOccurrence };

export interface FormState {
  title: string;
  allDay: boolean;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  calendarId: string;
  location: string;
  notes: string;
  busy: boolean;
  reminders: number[];
  repeat: Repeat;
}

export const MAX_REMINDERS = 5;

export const MAX_COUNT = 999;

const clock = (minutes: number): string => formatClock(minutes, true);

export function defaultReminders(allDay: boolean, context: CalendarContext): number[] {
  const minutes = context.settings.defaultReminderMinutes;
  if (minutes === null) return [];
  return allDay ? [ALL_DAY_REMINDERS[0]] : [minutes];
}

export function initialOf(
  target: EventDialogTarget,
  scope: "this" | "all",
  event: CalendarEvent | null,
  calendars: readonly Calendar[],
  context: CalendarContext,
): FormState {
  const fallbackCalendar =
    calendars.find((calendar) => calendar.isDefault)?.id ?? calendars[0]?.id ?? "";
  if (target.mode === "create") {
    const startMin = target.startMin;
    const allDay = startMin === null;
    const startTime = clock(startMin ?? 9 * 60);
    // a drag sets the end, a click leaves the default length
    const end =
      startMin !== null && target.endMin !== undefined
        ? addMinutes(`${target.date}T00:00`, target.endMin)
        : addMinutes(`${target.date}T${startTime}`, context.settings.defaultDurationMinutes);
    return {
      title: "",
      allDay,
      startDate: target.date,
      startTime,
      endDate: allDay ? (target.endDate ?? target.date) : end.slice(0, 10),
      endTime: end.slice(11, 16),
      calendarId: fallbackCalendar,
      location: "",
      notes: "",
      busy: true,
      reminders: defaultReminders(allDay, context),
      repeat: NO_REPEAT,
    };
  }
  const occurrence = target.occurrence;
  // a single occurrence is edited as shown on the grid, the series as saved
  const source = scope === "all" && event ? event : occurrence;
  return {
    title: source.title,
    allDay: source.allDay,
    startDate: source.start.slice(0, 10),
    startTime: source.allDay ? "09:00" : source.start.slice(11, 16),
    endDate: source.end.slice(0, 10),
    endTime: source.allDay ? "10:00" : source.end.slice(11, 16),
    calendarId: occurrence.calendarId,
    location: source.location,
    notes: source.notes,
    busy: occurrence.busy,
    reminders: [...(event?.reminders ?? occurrence.reminders)],
    repeat: parseRule(event?.rrule ?? null),
  };
}

export const startOf = (form: FormState): string =>
  form.allDay ? form.startDate : `${form.startDate}T${form.startTime}`;

export const endOf = (form: FormState): string =>
  form.allDay ? form.endDate : `${form.endDate}T${form.endTime}`;

/** Moving the start keeps the length */
export function movedStart(form: FormState, date: string, time: string): FormState {
  const gap = form.allDay
    ? diffMinutes(`${form.startDate}T00:00`, `${form.endDate}T00:00`)
    : diffMinutes(`${form.startDate}T${form.startTime}`, `${form.endDate}T${form.endTime}`);
  const end = addMinutes(`${date}T${form.allDay ? "00:00" : time}`, gap);
  return {
    ...form,
    startDate: date,
    startTime: time,
    endDate: end.slice(0, 10),
    endTime: form.allDay ? form.endTime : end.slice(11, 16),
  };
}

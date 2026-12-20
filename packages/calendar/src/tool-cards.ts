import { createHash } from "node:crypto";
import { AppError, CommonErrors, type Database } from "@mosaic/core";
import { parseRule, repeatWords, zonedToUtc } from "@mosaic/scheduler";
import type { z } from "zod";
import { listCalendars } from "./calendars.ts";
import { findConflicts } from "./expand.ts";
import { getEvent } from "./events.ts";
import { addDays, addMinutes, dateOf, diffMinutes, timeOf } from "./local.ts";
import type { Owner } from "./owner.ts";
import { listOccurrences } from "./reading.ts";
import { displayTimes, type EventRow } from "./records.ts";
import type { EventFields, EventPatch } from "./schemas.ts";
import type { DeleteInput } from "./tool-inputs.ts";
import type { OccurrenceView } from "./views.ts";

export interface CardRow {
  label: string;
  value: string;
}

export function eventCardPin(
  change: EventFields | EventPatch,
  timeZone: string,
  allDay: boolean,
): string {
  return createHash("sha256")
    .update(JSON.stringify([change, timeZone, allDay]))
    .digest("hex");
}

export function assertEventCardPin(pin: string | undefined, current: string): void {
  if (pin !== undefined && pin !== current)
    throw new AppError(CommonErrors.CONFLICT, {
      detail:
        "The event details changed after the card was shown. Ask the assistant to show it again.",
    });
}

/** a rule that is not understood comes back as written */
export function describeRepeat(rrule: string, language: string): string {
  const ru = language !== "en";
  try {
    const rule = parseRule(rrule);
    const tail = rule.count
      ? ru
        ? `, ${rule.count} раз`
        : `, ${rule.count} times`
      : rule.until
        ? `${ru ? ", до " : ", until "}${dateOf(rule.until)}`
        : "";
    return `${repeatWords(rule, language)}${tail}`;
  } catch {
    return rrule;
  }
}

const span = (minutes: number, ru: boolean): string => {
  if (minutes % 10_080 === 0) return `${minutes / 10_080} ${ru ? "нед." : "wk"}`;
  if (minutes % 1440 === 0) return `${minutes / 1440} ${ru ? "дн." : "d"}`;
  if (minutes % 60 === 0) return `${minutes / 60} ${ru ? "ч" : "h"}`;
  return `${minutes} ${ru ? "мин" : "min"}`;
};

// any midnight: an all-day event counts its reminders from 00:00
const MIDNIGHT = "2000-02-01T00:00";

function describeReminder(minutes: number, allDay: boolean, ru: boolean): string {
  if (allDay) {
    const at = addMinutes(MIDNIGHT, -minutes);
    const days = diffMinutes(`${dateOf(at)}T00:00`, MIDNIGHT);
    const day =
      days === 0
        ? ru
          ? "в тот же день"
          : "the same day"
        : ru
          ? `за ${span(days, ru)}`
          : `${span(days, ru)} before`;
    return `${day} ${ru ? "в" : "at"} ${timeOf(at)}`;
  }
  if (minutes === 0) return ru ? "в момент начала" : "at the start";
  if (minutes < 0)
    return ru
      ? `через ${span(-minutes, ru)} после начала`
      : `${span(-minutes, ru)} after the start`;
  return ru ? `за ${span(minutes, ru)}` : `${span(minutes, ru)} before`;
}

const describeReminders = (minutes: readonly number[], allDay: boolean, ru: boolean): string =>
  minutes.map((item) => describeReminder(item, allDay, ru)).join(", ");

const when = (view: Pick<OccurrenceView, "allDay" | "start" | "end">): string => {
  if (view.allDay) return view.start === view.end ? view.start : `${view.start} - ${view.end}`;
  return dateOf(view.start) === dateOf(view.end)
    ? `${view.start.replace("T", " ")}-${view.end.slice(11)}`
    : `${view.start.replace("T", " ")} - ${view.end.replace("T", " ")}`;
};

async function clashesWith(prisma: Database, owner: Owner, fields: EventFields): Promise<string[]> {
  const startsAt = zonedToUtc(
    fields.allDay ? `${fields.start}T00:00` : fields.start,
    owner.timeZone,
  );
  const endsAt = zonedToUtc(
    fields.allDay ? addDays(`${fields.end}T00:00`, 1) : fields.end,
    owner.timeZone,
  );
  const around = await listOccurrences(prisma, { from: startsAt, to: endsAt });
  const clashes = findConflicts(around, { startsAt, endsAt });
  return clashes.map((item) => item.title);
}

export async function createRows(
  prisma: Database,
  owner: Owner,
  fields: EventFields,
): Promise<CardRow[]> {
  const ru = owner.language !== "en";
  const clashes = await clashesWith(prisma, owner, fields);
  const calendars = await listCalendars(prisma, owner);
  const calendar =
    calendars.find((item) => item.id === fields.calendarId) ??
    calendars.find((item) => item.isDefault);
  return [
    { label: ru ? "Событие" : "Event", value: fields.title },
    {
      label: ru ? "Когда" : "When",
      value: when({ allDay: fields.allDay, start: fields.start, end: fields.end }),
    },
    ...(calendar ? [{ label: ru ? "Календарь" : "Calendar", value: calendar.name }] : []),
    ...(fields.location ? [{ label: ru ? "Место" : "Where", value: fields.location }] : []),
    ...(fields.rrule
      ? [
          {
            label: ru ? "Повторение" : "Repeats",
            value: describeRepeat(fields.rrule, owner.language),
          },
        ]
      : []),
    ...(fields.reminders.length > 0
      ? [
          {
            label: ru ? "Напомнить" : "Remind",
            value: describeReminders(fields.reminders, fields.allDay, ru),
          },
        ]
      : []),
    ...(clashes.length > 0
      ? [{ label: ru ? "Пересекается с" : "Clashes with", value: clashes.join(", ") }]
      : []),
  ];
}

export function updateRows(owner: Owner, row: EventRow, patch: EventPatch): CardRow[] {
  const ru = owner.language !== "en";
  const was = displayTimes(row);
  const changed = (before: string, after: string): string =>
    ru ? `${after} (было: ${before})` : `${after} (was: ${before})`;
  const empty = ru ? "пусто" : "empty";
  const rows = [
    { label: ru ? "Событие" : "Event", value: row.title },
    ...(patch.title !== undefined
      ? [{ label: ru ? "Название" : "Title", value: changed(row.title, patch.title) }]
      : []),
    ...(patch.start !== undefined && patch.end !== undefined
      ? [
          {
            label: ru ? "Время" : "Time",
            value: changed(
              when({ allDay: row.allDay, ...was }),
              when({ allDay: row.allDay, start: patch.start, end: patch.end }),
            ),
          },
        ]
      : []),
    ...(patch.location !== undefined
      ? [{ label: ru ? "Место" : "Where", value: patch.location || empty }]
      : []),
    ...(patch.notes !== undefined
      ? [{ label: ru ? "Заметка" : "Notes", value: patch.notes || empty }]
      : []),
    ...(patch.rrule !== undefined
      ? [
          {
            label: ru ? "Повторение" : "Repeats",
            value: patch.rrule ? describeRepeat(patch.rrule, owner.language) : ru ? "нет" : "none",
          },
        ]
      : []),
    ...(patch.reminders !== undefined
      ? [
          {
            label: ru ? "Напомнить" : "Remind",
            value: describeReminders(patch.reminders, row.allDay, ru) || empty,
          },
        ]
      : []),
    {
      label: ru ? "Что менять" : "Applies to",
      value:
        patch.scope === "this"
          ? `${ru ? "только это" : "this one"} (${patch.occurrence ?? ""})`
          : ru
            ? "всё"
            : "all",
    },
  ];
  return rows;
}

const reach = (row: EventRow, input: z.output<typeof DeleteInput>, ru: boolean): string => {
  if (input.scope === "this")
    return `${ru ? "только это" : "this one"} (${input.occurrence ?? ""})`;
  if (row.rrule) return ru ? "всю серию" : "the whole series";
  return ru ? "событие" : "the event";
};

export async function deleteRows(
  prisma: Database,
  owner: Owner,
  input: z.output<typeof DeleteInput>,
): Promise<CardRow[]> {
  const ru = owner.language !== "en";
  const { row } = await getEvent(prisma, input.eventId);
  return [
    { label: ru ? "Удалить событие" : "Delete event", value: row.title },
    { label: ru ? "Когда" : "When", value: when({ allDay: row.allDay, ...displayTimes(row) }) },
    { label: ru ? "Что удалить" : "Applies to", value: reach(row, input, ru) },
  ];
}

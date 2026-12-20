import { toLocale } from "@mosaic/i18n";
import { type Database, runAsSystem } from "@mosaic/core";
import { nextOccurrence, parseRule, schedule, zonedToUtc } from "@mosaic/scheduler";
import { compact, addMinutes, timeOf } from "./local.ts";
import type { EventRecord, ExceptionRecord } from "./expand.ts";
import type { CalendarSettings } from "./schemas.ts";

/** The `scheduled_fire.source` of an event reminder; the key is `<event id>:<minutes>` */
export const REMINDER_SOURCE = "calendar";

/** 9:00 of the day, the same the event form of the web starts with */
const ALL_DAY_REMINDER = -540;

/** what an event is reminded by when nobody said, the owner's own choice in the calendar settings */
export function defaultReminders(settings: CalendarSettings, allDay: boolean): number[] {
  const minutes = settings.defaultReminderMinutes;
  if (minutes === null) return [];
  return [allDay ? ALL_DAY_REMINDER : minutes];
}

const TEXTS = {
  ru: {
    now: "Сейчас",
    before: (minutes: number): string => {
      if (minutes % 10_080 === 0) return `Через ${minutes / 10_080} нед.`;
      if (minutes % 1440 === 0) return `Через ${minutes / 1440} дн.`;
      if (minutes % 60 === 0) return `Через ${minutes / 60} ч`;
      return `Через ${minutes} мин`;
    },
    allDay: "Весь день",
  },
  en: {
    now: "Now",
    before: (minutes: number): string => {
      if (minutes % 10_080 === 0) return `In ${minutes / 10_080} wk`;
      if (minutes % 1440 === 0) return `In ${minutes / 1440} d`;
      if (minutes % 60 === 0) return `In ${minutes / 60} h`;
      return `In ${minutes} min`;
    },
    allDay: "All day",
  },
} as const;

/** fixed when scheduled, so it must read right for every repeat */
export function reminderBody(
  event: Pick<EventRecord, "allDay" | "location">,
  startLocal: string,
  minutes: number,
  language: string,
): string {
  const texts = TEXTS[toLocale(language)];
  const lead = minutes <= 0 && !event.allDay ? texts.now : minutes > 0 ? texts.before(minutes) : "";
  const when = event.allDay ? texts.allDay : timeOf(startLocal);
  return [lead === "" ? when : `${lead} · ${when}`, event.location]
    .filter((part) => part !== "")
    .join("\n");
}

/** UNTIL moves with the offset, so reminders stop with their occurrences */
function shiftedRule(rrule: string, minutes: number): string {
  const { until } = parseRule(rrule);
  if (until === null) return rrule;
  return rrule.replace(/UNTIL=[^;]+/i, `UNTIL=${compact(addMinutes(until, minutes))}`);
}

/** one repeating row per offset from the first occurrence, so COUNT and INTERVAL keep their anchor (spec 9.1) */
export async function syncReminders(
  prisma: Database,
  userId: string,
  event: EventRecord,
  exceptions: readonly ExceptionRecord[],
  language: string,
  now: Date = new Date(),
): Promise<void> {
  await cancelReminders(prisma, userId, event.id);
  const offsets = [...new Set(event.reminders)];
  const ref = { type: "calendar.event", id: event.id };

  for (const minutes of offsets) {
    if (event.rrule === null) {
      const at = addMinutes(event.startLocal, -minutes);
      if (zonedToUtc(at, event.timeZone) <= now) continue;
      await schedule(prisma, {
        userId,
        source: REMINDER_SOURCE,
        key: `${event.id}:${minutes}`,
        urgent: true,
        at,
        timeZone: event.timeZone,
        title: event.title,
        body: reminderBody(event, event.startLocal, minutes, language),
        ref,
      });
      continue;
    }

    const anchor = addMinutes(event.startLocal, -minutes);
    const rule = shiftedRule(event.rrule, -minutes);
    const skipped = exceptions.map((exception) => addMinutes(exception.originalLocal, -minutes));
    const first = nextOccurrence(rule, anchor, event.timeZone, now, skipped);
    if (first !== null) {
      await schedule(prisma, {
        userId,
        source: REMINDER_SOURCE,
        key: `${event.id}:${minutes}`,
        urgent: true,
        at: anchor,
        timeZone: event.timeZone,
        rrule: rule,
        exdates: skipped,
        firstFire: first,
        title: event.title,
        body: reminderBody(event, event.startLocal, minutes, language),
        ref,
      });
    }

    for (const exception of exceptions) {
      if (exception.kind !== "modified" || !exception.startLocal) continue;
      const at = addMinutes(exception.startLocal, -minutes);
      if (zonedToUtc(at, event.timeZone) <= now) continue;
      await schedule(prisma, {
        userId,
        source: REMINDER_SOURCE,
        key: `${event.id}:${minutes}:${exception.originalLocal}`,
        urgent: true,
        at,
        timeZone: event.timeZone,
        title: exception.title ?? event.title,
        body: reminderBody(
          { allDay: event.allDay, location: exception.location ?? event.location },
          exception.startLocal,
          minutes,
          language,
        ),
        ref,
      });
    }
  }
}

/** Drops every reminder of an event, the one-off ones of moved occurrences included */
export async function cancelReminders(
  prisma: Database,
  userId: string,
  eventId: string,
): Promise<void> {
  await runAsSystem(() =>
    prisma.scheduledFire.deleteMany({
      where: { userId, source: REMINDER_SOURCE, key: { startsWith: `${eventId}:` } },
    }),
  );
}

/** Drops the reminders of several events at once, for a calendar that is deleted with its events */
export async function cancelRemindersOf(
  prisma: Database,
  userId: string,
  eventIds: readonly string[],
): Promise<void> {
  for (const eventId of eventIds) await cancelReminders(prisma, userId, eventId);
}

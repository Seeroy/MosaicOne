import type { Reminder } from "./reminders-api.ts";
import type { Strings } from "./strings.ts";

const format = (iso: string | null, zone: string): string =>
  iso === null
    ? ""
    : new Date(iso).toLocaleString(undefined, {
        timeZone: zone,
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });

/** The moment of a reminder and what is special about it, in one line */
export const whenOf = (reminder: Reminder, t: Strings): string =>
  [
    reminder.past
      ? format(reminder.lastFiredAt, reminder.timeZone) || reminder.at.replace("T", " ")
      : format(reminder.fireAt, reminder.timeZone),
    ...(reminder.repeats ? [t.repeats] : []),
    ...(reminder.snoozedUntil !== null ? [t.snoozed] : []),
    ...(reminder.done ? [t.doneMark] : []),
  ].join(" · ");

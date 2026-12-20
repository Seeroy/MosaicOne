import { z } from "zod";
import type { BodyPatch } from "../backend/schemas.ts";

const ReminderSchema = z.object({
  id: z.uuid(),
  text: z.string(),
  at: z.string(),
  timeZone: z.string(),
  repeats: z.boolean(),
  fireAt: z.string().nullable(),
  past: z.boolean(),
  lastFiredAt: z.string().nullable(),
  done: z.boolean(),
  snoozedUntil: z.string().nullable(),
  /** the in-app screen of the thing the reminder is about, when its module shows one */
  link: z.string().nullable(),
  automatic: z.boolean(),
});

export const ReminderListSchema = z.object({ reminders: z.array(ReminderSchema) });
export const CreatedSchema = z.object({ id: z.uuid() });
export const OkSchema = z.object({}).passthrough();

export type Reminder = z.output<typeof ReminderSchema>;
export type ReminderPatch = z.input<typeof BodyPatch>;
export type RepeatChoice = "none" | "day" | "week" | "month" | "year";

/** The browser's time zone: reminders are created on the wall clock of where the owner is */
export const browserTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** `YYYY-MM-DDTHH:mm` for an `<input type="datetime-local">`, an hour from now rounded to the next quarter */
export function defaultWhen(now: Date = new Date()): string {
  const ms = Math.ceil((now.getTime() + 60 * 60_000) / (15 * 60_000)) * 15 * 60_000;
  const local = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

import type { SharedCalendar } from "@mosaic/api-client";

export type SharedEventTarget =
  | { mode: "open"; calendarId: string; eventId: string; title: string }
  | { mode: "create"; calendar: SharedCalendar; date: string };

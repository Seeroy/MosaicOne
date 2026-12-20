import type { PointedRef } from "./ref.ts";

/** A schedule the core keeps and delivers as a notification when its time comes */
export interface ScheduleRequest {
  userId: string;
  /** one schedule per key inside the module: scheduling the key again moves it */
  key: string;
  /** wall-clock time `YYYY-MM-DDTHH:mm` in `timeZone`; the repeat counts its days on that wall clock */
  at: string;
  timeZone: string;
  /** a subset of RRULE: FREQ=DAILY|WEEKLY|MONTHLY|YEARLY, INTERVAL, BYDAY for weekly */
  rrule?: string | undefined;
  title: string;
  body?: string | undefined;
  /** passes quiet hours and focus and reaches Web Push when Telegram cannot; needs `permissions.notifyUrgent` */
  urgent?: boolean | undefined;
  /** the thing the notification is about, it gets a link to its screen in the app and in Telegram */
  ref?: PointedRef | undefined;
}

export interface OccurrencesRequest {
  /** the first fire, `YYYY-MM-DDTHH:mm` on the wall clock of `timeZone` */
  at: string;
  timeZone: string;
  /** as `ScheduleRequest.rrule`; without it the only occurrence is `at` itself */
  rrule?: string | undefined;
  /** the period `[from, to)`, ISO 8601 UTC */
  from: string;
  to: string;
}

export interface ScheduleState {
  /** the next fire, ISO 8601 UTC */
  fireAt: string;
  /** a one-off that has fired; a repeating schedule never finishes by itself */
  done: boolean;
  lastFiredAt: string | null;
}

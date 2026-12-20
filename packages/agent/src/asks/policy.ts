import { utcToLocal } from "@mosaic/scheduler";
import type { AskStatus } from "./types.ts";

// When a question may be asked at all: pure rules, so they can be read and tested in one place

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MAX_WAIT_DAYS = 14;
const MAX_TALK_GAP_DAYS = 7;
/** Two questions after records never come closer than this */
export const SHORT_GAP_MS = 15 * 60 * 1000;

export interface Past {
  status: AskStatus;
  createdAt: Date;
  expiresAt: Date;
}

type Reaction = "welcomed" | "refused" | "waiting";

function reactionOf(past: Past, now: Date): Reaction {
  switch (past.status) {
    case "done":
    case "ready":
    case "working":
      return "welcomed";
    case "declined":
    case "muted":
    case "expired":
      return "refused";
    case "open":
      // silence counts like a refusal once the question has run out
      return past.expiresAt.getTime() <= now.getTime() ? "refused" : "waiting";
    default:
      return past.status satisfies never;
  }
}

/** Refusals and silences since the last answer that was welcomed; `history` is newest first */
export function refusalStreak(history: readonly Past[], now: Date): number {
  let streak = 0;
  for (const past of history) {
    const reaction = reactionOf(past, now);
    if (reaction === "welcomed") break;
    if (reaction === "refused") streak += 1;
  }
  return streak;
}

/** How many days to leave a question alone: a day after the first refusal, then twice as long each time */
const waitDays = (streak: number, most: number): number =>
  streak <= 0 ? 0 : Math.min(2 ** (streak - 1), most);

/** Whether the same question may come again; one that still waits is not asked twice */
export function mayAskAgain(history: readonly Past[], now: Date): boolean {
  const [last] = history;
  if (!last) return true;
  if (reactionOf(last, now) === "waiting") return false;
  const wait = waitDays(refusalStreak(history, now), MAX_WAIT_DAYS) * DAY_MS;
  return now.getTime() - last.createdAt.getTime() >= wait;
}

/** The evening talk counts days of the owner, so one asked late yesterday does not cost today's */
export function mayTalkToday(history: readonly Past[], now: Date, timeZone: string): boolean {
  const [last] = history;
  if (!last) return true;
  const dayOf = (instant: Date): number =>
    Date.parse(`${utcToLocal(instant, timeZone).slice(0, 10)}T00:00:00Z`) / DAY_MS;
  const since = dayOf(now) - dayOf(last.createdAt);
  return since >= Math.max(1, waitDays(refusalStreak(history, now), MAX_TALK_GAP_DAYS));
}

/** The cap of the day shrinks while the questions of any kind keep being refused or ignored */
export function dailyCap(limit: number, history: readonly Past[], now: Date): number {
  if (limit <= 0) return 0;
  return Math.max(1, limit - Math.floor(refusalStreak(history, now) / 3));
}

export interface Silence {
  quietEnabled: boolean;
  quietFrom: string;
  quietTo: string;
  focusUntil: Date | null;
}

/** Quiet hours or focus mode: nothing is asked then, a late question about an old record is worth nothing */
export function isSilent(
  silence: Silence | null,
  held: boolean,
  timeZone: string,
  now: Date,
): boolean {
  if (held) return true;
  if (!silence) return false;
  if (silence.focusUntil && silence.focusUntil.getTime() > now.getTime()) return true;
  if (!silence.quietEnabled) return false;
  const clock = utcToLocal(now, timeZone).slice(11, 16);
  const { quietFrom: from, quietTo: to } = silence;
  return from <= to ? clock >= from && clock < to : clock >= from || clock < to;
}

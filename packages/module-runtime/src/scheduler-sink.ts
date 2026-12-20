import type { Database } from "@mosaic/core";
import {
  cancel,
  isLocalDateTime,
  isTimeZone,
  occurrencesBetween,
  schedule,
  SchedulerInputError,
  status,
  zonedToUtc,
} from "@mosaic/scheduler";
import type { OccurrencesRequest } from "@mosaic/sdk";
import type { SchedulerSink } from "./ctx/options.ts";

const MAX_OCCURRENCES = 500;

function occurrencesOf({ at, timeZone, rrule, from, to }: OccurrencesRequest): string[] {
  if (!isLocalDateTime(at))
    throw new SchedulerInputError(`"${at}" is not a date and time like 2026-12-03T10:00`);
  if (!isTimeZone(timeZone)) throw new SchedulerInputError(`Unknown time zone ${timeZone}`);
  const start = new Date(from);
  const end = new Date(to);
  if (rrule !== undefined) {
    return occurrencesBetween(rrule, at, timeZone, start, end, [], MAX_OCCURRENCES).map((item) =>
      item.instant.toISOString(),
    );
  }
  const instant = zonedToUtc(at, timeZone);
  return instant >= start && instant < end ? [instant.toISOString()] : [];
}

/** `ctx.scheduler` of in-process modules, over the scheduler package and the core database */
export function createSchedulerSink(prisma: Database): SchedulerSink {
  return {
    schedule: (source, request) => schedule(prisma, { ...request, source }),
    cancel: (source, userId, key) => cancel(prisma, { userId, source, key }),
    occurrences: occurrencesOf,
    async status(source, userId, keys) {
      const states = await status(prisma, { userId, source, keys });
      return Object.fromEntries(
        [...states].map(([key, state]) => [
          key,
          {
            fireAt: state.fireAt.toISOString(),
            done: state.done,
            lastFiredAt: state.lastFiredAt?.toISOString() ?? null,
          },
        ]),
      );
    },
  };
}

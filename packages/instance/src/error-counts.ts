import { type Database, runAsSystem } from "@mosaic/core";
import type { Redis } from "ioredis";
import { readTelemetry, telemetryEnabled } from "./telemetry-choice.ts";

// problem+json answers of the api by catalog code, kept in Redis for a day for the statistics (spec 11.8)

const HOUR_MS = 60 * 60 * 1000;
const HOURS = 24;

const keyOf = (hour: number): string => `mosaic:stats:http-errors:${hour}`;

/** Counts one answer; without the consent of the owner nothing is written anywhere */
export async function countHttpError(
  prisma: Database,
  redis: Redis,
  code: string,
  environment: Record<string, string | undefined>,
  now: Date = new Date(),
): Promise<void> {
  const state = await runAsSystem(() => readTelemetry(prisma));
  if (!telemetryEnabled(state, environment)) return;
  const key = keyOf(Math.floor(now.getTime() / HOUR_MS));
  await redis
    .multi()
    .hincrby(key, code, 1)
    .expire(key, ((HOURS + 1) * HOUR_MS) / 1000)
    .exec();
}

/** The counts of the last day, one pair per code */
export async function readHttpErrors(
  redis: Redis,
  now: Date = new Date(),
): Promise<Array<readonly [string, number]>> {
  const current = Math.floor(now.getTime() / HOUR_MS);
  const hours = await Promise.all(
    Array.from({ length: HOURS }, (_, back) => redis.hgetall(keyOf(current - back))),
  );
  const totals = new Map<string, number>();
  for (const [code, count] of hours.flatMap((hour) => Object.entries(hour))) {
    totals.set(code, (totals.get(code) ?? 0) + Number(count));
  }
  return [...totals];
}

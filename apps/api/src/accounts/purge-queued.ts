import type { Redis } from "ioredis";
import { bullQueueNames, withBullQueue } from "../logs/bull-queues.ts";

const STATES = [
  "waiting",
  "delayed",
  "failed",
  "completed",
  "prioritized",
  "waiting-children",
] as const;

const belongsTo = (data: unknown, userId: string): boolean =>
  typeof data === "object" && data !== null && "userId" in data && data.userId === userId;

/** jobs of the account in every queue, found by what they carry or by the id of the thing they work on */
export async function purgeQueuedJobs(
  redis: Redis,
  userId: string,
  workIds: ReadonlySet<string>,
): Promise<number> {
  let removed = 0;
  for (const name of await bullQueueNames(redis)) {
    removed += await withBullQueue(redis, name, async (queue) => {
      let taken = 0;
      for (const job of await queue.getJobs([...STATES])) {
        if (!belongsTo(job.data, userId) && !(job.id !== undefined && workIds.has(job.id)))
          continue;
        // a job a worker holds right now cannot be taken; the worker sees the account gone and drops it
        if (
          await job.remove().then(
            () => true,
            () => false,
          )
        )
          taken += 1;
      }
      return taken;
    });
  }
  return removed;
}

/** keys of the account in Redis: counters, stop signals and the like, named by its id */
export async function purgeAccountKeys(redis: Redis, userId: string): Promise<number> {
  let removed = 0;
  let cursor = "0";
  do {
    const [next, keys] = await redis.scan(cursor, "MATCH", `*${userId}*`, "COUNT", 1000);
    cursor = next;
    if (keys.length > 0) removed += await redis.unlink(...keys);
  } while (cursor !== "0");
  return removed;
}

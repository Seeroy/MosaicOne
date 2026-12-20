import { Queue } from "bullmq";
import type { Redis } from "ioredis";

/** queues are found by their `meta` keys, no registration needed (ADR-0025) */
export async function bullQueueNames(redis: Redis): Promise<string[]> {
  const names = new Set<string>();
  let cursor = "0";
  do {
    const [next, keys] = await redis.scan(cursor, "MATCH", "bull:*:meta", "COUNT", 500);
    cursor = next;
    for (const key of keys) names.add(key.slice("bull:".length, -":meta".length));
  } while (cursor !== "0");
  return [...names].toSorted();
}

export async function withBullQueue<T>(
  redis: Redis,
  name: string,
  work: (queue: Queue) => Promise<T>,
): Promise<T> {
  const queue = new Queue(name, { connection: redis });
  try {
    return await work(queue);
  } finally {
    // closes the queue object only: the shared connection stays open
    await queue.close();
  }
}

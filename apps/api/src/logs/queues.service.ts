import { InjectRedis, redact } from "@mosaic/core";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { bullQueueNames, withBullQueue } from "./bull-queues.ts";
import type { QueueStateSchema } from "./queue.schemas.ts";
import type { z } from "zod";

const FAILED_SHOWN = 5;
const MAX_REASON = 500;

export type QueueState = z.output<typeof QueueStateSchema>;

/** a job of the viewer, or one with nothing in it that could belong to anybody */
const readableBy = (data: unknown, viewer: string): boolean =>
  typeof data !== "object" ||
  data === null ||
  Object.keys(data).length === 0 ||
  ("userId" in data && data.userId === viewer);

/** read only, no payloads (ADR-0025) */
@Injectable()
export class QueuesService {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  /** the reason of a job of somebody else may quote their content, so it is left out */
  async list(viewer: string): Promise<QueueState[]> {
    return Promise.all(
      (await bullQueueNames(this.redis)).map((name) =>
        withBullQueue(this.redis, name, async (queue) => {
          const counts = await queue.getJobCounts(
            "waiting",
            "active",
            "delayed",
            "failed",
            "completed",
          );
          const failed = await queue.getFailed(0, FAILED_SHOWN - 1);
          return {
            name,
            waiting: counts["waiting"] ?? 0,
            active: counts["active"] ?? 0,
            delayed: counts["delayed"] ?? 0,
            failed: counts["failed"] ?? 0,
            completed: counts["completed"] ?? 0,
            failures: failed.map((job) => ({
              id: String(job.id),
              name: job.name,
              reason: readableBy(job.data, viewer)
                ? redact(job.failedReason ?? "").slice(0, MAX_REASON)
                : "",
              failedAt: job.finishedOn ? new Date(job.finishedOn) : null,
            })),
          };
        }),
      ),
    );
  }
}

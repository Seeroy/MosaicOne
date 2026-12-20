import { z } from "zod";

export const QueueStateSchema = z.object({
  name: z.string(),
  waiting: z.number().int(),
  active: z.number().int(),
  delayed: z.number().int(),
  failed: z.number().int(),
  completed: z.number().int(),
  /** the latest failed jobs, without their payloads */
  failures: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      reason: z.string(),
      failedAt: z.date().nullable(),
    }),
  ),
});

export const QueueListSchema = z
  .object({ queues: z.array(QueueStateSchema) })
  .meta({ id: "QueueList" });

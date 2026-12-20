/** The connection checks of MCP servers: asked for by anyone, run by the worker (ADR-0062) */
import { Queue } from "bullmq";
import { z } from "zod";

export const MCP_CHECK_QUEUE = "extensions.mcp-check";

export const McpCheckJobSchema = z.object({
  userId: z.uuid(),
  serverId: z.uuid(),
  /** a newer request replaces it, and then the outcome of an older job is thrown away */
  checkId: z.uuid(),
});
export type McpCheckJob = z.output<typeof McpCheckJobSchema>;

/** A first start downloads the package: past this a check without an outcome is taken for lost */
export const CHECK_STALL_MS = 5 * 60 * 1000;

export interface CheckQueue {
  add(job: McpCheckJob): Promise<void>;
  close(): Promise<void>;
}

export function mcpCheckQueue(redisUrl: string): CheckQueue {
  const queue = new Queue(MCP_CHECK_QUEUE, { connection: { url: redisUrl } });
  return {
    add: async (job) => {
      await queue.add("check", job, {
        jobId: job.checkId,
        removeOnComplete: true,
        removeOnFail: 20,
      });
    },
    close: () => queue.close(),
  };
}

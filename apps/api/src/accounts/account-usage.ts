import { sharedSpent } from "@mosaic/agent/shared-ai";
import { type Database, readStorageUsage, runAsSystem, storageQuota } from "@mosaic/core";
import type { z } from "zod";
import type { AccountUsageSchema } from "./rights.schemas.ts";

export interface AccountConsumption {
  sharedSpentRub: number;
  usage: z.output<typeof AccountUsageSchema>;
}

/** what an account has used of what it is given: amounts only, never what they are made of */
export async function readAccountUsage(
  prisma: Database,
  userId: string,
): Promise<AccountConsumption> {
  const [spent, storage, quotaBytes, jobs, backgroundTasks] = await Promise.all([
    sharedSpent(prisma, userId),
    readStorageUsage(prisma, userId),
    storageQuota(prisma, userId),
    runAsSystem(() => prisma.job.count({ where: { userId } })),
    runAsSystem(() =>
      prisma.backgroundTask.count({ where: { userId, status: { in: ["active", "paused"] } } }),
    ),
  ]);
  const { total, ...parts } = storage;
  return {
    sharedSpentRub: spent.rub,
    usage: {
      storage: { ...parts, totalBytes: total, quotaBytes },
      sharedSpentTokens: spent.tokens,
      jobs,
      backgroundTasks,
    },
  };
}

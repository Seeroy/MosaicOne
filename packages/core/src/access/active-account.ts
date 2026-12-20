import { runAsSystem } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";

/** Asked right before work is done for a person, so a block holds for what was queued before it */
export async function isActiveAccount(prisma: Database, userId: string): Promise<boolean> {
  const found = await runAsSystem(() =>
    prisma.user.count({ where: { id: userId, blockedAt: null } }),
  );
  return found > 0;
}

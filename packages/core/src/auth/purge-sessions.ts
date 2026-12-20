import { runAsSystem } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";

/** an ended session never comes back; its push subscription goes with the row */
export async function purgeSessions(prisma: Database, now: Date = new Date()): Promise<number> {
  const result = await runAsSystem(() =>
    prisma.session.deleteMany({
      where: { OR: [{ revokedAt: { not: null } }, { expiresAt: { lte: now } }] },
    }),
  );
  return result.count;
}

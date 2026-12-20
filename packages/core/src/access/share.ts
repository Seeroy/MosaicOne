import { runAsSystem } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";

/** how many of the slots of a shared queue one account may hold, so that one is always left to the rest */
export async function slotsOfOne(prisma: Database, slots: number): Promise<number> {
  const accounts = await runAsSystem(() => prisma.user.count({ where: { blockedAt: null } }));
  return accounts > 1 ? Math.max(1, slots - 1) : slots;
}

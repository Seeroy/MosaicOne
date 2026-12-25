import { type Database, runAsSystem } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { MEMORY_TIDY_CALL_PREFIX } from "../memory-tidy.ts";

/** A plan or a card nobody came back to for this long is dropped */
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

/** Spans every owner, for the worker's sweep */
export function expireStale(
  prisma: Database,
  now: Date = new Date(),
): Promise<{ cards: number; plans: number }> {
  return runAsSystem(async () => {
    const before = new Date(now.getTime() - STALE_AFTER_MS);
    // a background task may wait for the owner far longer, and ends its own cards
    const notOfLiveTask: Prisma.ConversationWhereInput = {
      OR: [
        { workingTask: { is: null } },
        { workingTask: { is: { status: { in: ["done", "stopped"] } } } },
      ],
    };
    const cards = await prisma.toolCall.updateMany({
      where: {
        status: "pending",
        createdAt: { lt: before },
        // the nightly memory cards have their own, longer window
        NOT: { callId: { startsWith: MEMORY_TIDY_CALL_PREFIX } },
        run: { conversation: notOfLiveTask },
      },
      data: { status: "expired", decidedAt: now },
    });
    const plans = await prisma.conversation.updateMany({
      where: {
        plan: { not: Prisma.DbNull },
        runs: { none: { createdAt: { gte: before } } },
        ...notOfLiveTask,
      },
      data: { plan: Prisma.DbNull },
    });
    return { cards: cards.count, plans: plans.count };
  });
}

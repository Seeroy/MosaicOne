import type { Database } from "@mosaic/core";
import { cardReplyOf } from "../card-reply.ts";
import { PrismaToolCalls } from "./tool-calls.ts";

/** returns the run of the old card, null if there was no new call or the owner already decided */
export async function withdrawReplacedCard(
  prisma: Database,
  runId: string,
  parts: unknown,
): Promise<string | null> {
  const reply = cardReplyOf(parts);
  if (!reply) return null;
  const again = await prisma.toolCall.findFirst({
    where: { runId, name: reply.tool, status: { in: ["pending", "ok"] } },
    select: { id: true },
  });
  if (!again) return null;
  const decidedAt = new Date();
  const claimed = await prisma.toolCall.updateMany({
    where: { id: reply.toolCallId, status: "pending" },
    data: { status: "declined", decidedAt },
  });
  if (claimed.count === 0) return null;
  // written once more through the store, which is what puts the refusal into the audit log
  const old = await new PrismaToolCalls(prisma).update(reply.toolCallId, {
    status: "declined",
    decidedAt,
  });
  return old.runId;
}

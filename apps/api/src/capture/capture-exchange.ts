import type { OwnerChannel } from "@mosaic/agent";
import { partForOwnerMessage } from "@mosaic/agent/parts";
import { type Database, RequestContext } from "@mosaic/core";

/** The exchange in the main conversation: the owner's words and a finished run that no model took part in */
export function recordExchange(
  prisma: Database,
  conversationId: string,
  channel: OwnerChannel,
  said: string,
  answer: string,
  /** the words are somebody else's, which the agent has to know when it reads the history */
  forwarded = false,
): Promise<string> {
  const userId = RequestContext.userId();
  return prisma.$transaction(async (tx) => {
    const { partId } = await partForOwnerMessage(tx, conversationId);
    const message = await tx.message.create({
      data: {
        userId,
        conversationId,
        partId,
        role: "user",
        channel,
        text: said,
        ...(forwarded && { parts: [{ type: "forwarded" }] }),
      },
      select: { id: true },
    });
    const now = new Date();
    const run = await tx.agentRun.create({
      data: {
        userId,
        conversationId,
        triggerMessageId: message.id,
        status: "completed",
        startedAt: now,
        finishedAt: now,
      },
      select: { id: true },
    });
    await tx.message.update({ where: { id: message.id }, data: { runId: run.id } });
    await tx.message.create({
      data: {
        userId,
        conversationId,
        partId,
        role: "assistant",
        channel,
        text: answer,
        runId: run.id,
      },
    });
    await tx.conversation.update({ where: { id: conversationId }, data: { updatedAt: now } });
    return run.id;
  });
}

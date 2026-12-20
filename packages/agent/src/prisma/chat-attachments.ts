import type { Database } from "@mosaic/core";
import { type AttachmentPart, attachmentsOf } from "@mosaic/media";

/** most files of one talk looked at, newest first */
const MAX_MESSAGES = 200;

/** Which talk a call was made from: the message being answered, or the run of a card decided later */
export interface TalkPoint {
  triggerMessageId?: string | undefined;
  runId?: string | undefined;
}

export type TalkAttachment = AttachmentPart & { current: boolean };

async function triggerOf(prisma: Database, point: TalkPoint) {
  const run =
    point.runId === undefined
      ? null
      : await prisma.agentRun.findFirst({
          where: { id: point.runId },
          select: { id: true, triggerMessageId: true },
        });
  const messageId = point.triggerMessageId ?? run?.triggerMessageId;
  if (messageId === undefined) return null;
  const message = await prisma.message.findFirst({
    where: { id: messageId },
    select: { id: true, conversationId: true, partId: true, runId: true },
  });
  return message && { ...message, runId: run?.id ?? message.runId };
}

/** call it as the owner: the scoped client is what keeps another user's talk out */
export async function talkAttachments(
  prisma: Database,
  point: TalkPoint,
): Promise<TalkAttachment[]> {
  const trigger = await triggerOf(prisma, point);
  if (!trigger) return [];
  const messages = await prisma.message.findMany({
    where: {
      conversationId: trigger.conversationId,
      partId: trigger.partId,
      role: "user",
      channel: { not: "decision" },
      // messages collected into the same run were written after the first one
      OR: [{ id: { lte: trigger.id } }, ...(trigger.runId ? [{ runId: trigger.runId }] : [])],
    },
    orderBy: { id: "desc" },
    take: MAX_MESSAGES,
    select: { id: true, runId: true, parts: true },
  });
  const found = messages.flatMap((message) => {
    const current =
      message.id === trigger.id || (trigger.runId !== null && message.runId === trigger.runId);
    return attachmentsOf(message.parts).map((part) => ({ ...part, current }));
  });
  if (found.length === 0) return [];
  const alive = await prisma.artifact.findMany({
    where: { id: { in: found.map((part) => part.artifactId) }, deletedAt: null },
    select: { id: true },
  });
  const kept = new Set(alive.map((row) => row.id));
  const seen = new Set<string>();
  return found.filter((part) => {
    if (!kept.has(part.artifactId) || seen.has(part.artifactId)) return false;
    seen.add(part.artifactId);
    return true;
  });
}

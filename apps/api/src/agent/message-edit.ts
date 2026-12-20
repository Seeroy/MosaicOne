import { type Database, RequestContext, toJson } from "@mosaic/core";
import { z } from "zod";

export type Rewritten =
  | { kind: "unchanged" }
  /** nobody has read the message yet */
  | { kind: "updated" }
  /** `stale` is to be stopped, `runId` queued in its place */
  | { kind: "restarted"; stale: string; runId: string }
  | { kind: "late" };

const VoiceParts = z.array(z.looseObject({ type: z.string() })).catch([]);

const isVoice = (parts: unknown): boolean =>
  VoiceParts.parse(parts).some((part) => part.type === "voice");

/** Changes the words of a message of the owner while its answer is still to come */
export async function rewriteTelegramMessage(
  prisma: Database,
  telegramMessageId: number,
  text: string,
): Promise<Rewritten> {
  const userId = RequestContext.userId();
  const message = await prisma.message.findFirst({
    where: {
      userId,
      role: "user",
      channel: "telegram",
      parts: { array_contains: toJson([{ type: "telegram", messageId: telegramMessageId }]) },
    },
    orderBy: { id: "desc" },
  });
  // the words of a voice message are its transcript, the caption alone would replace them
  if (!message?.runId || isVoice(message.parts)) return { kind: "late" };
  const { id, conversationId, runId } = message;
  if (message.text === text) return { kind: "unchanged" };
  return prisma.$transaction(async (tx): Promise<Rewritten> => {
    // the lock a worker takes before it claims a run
    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    const own = await tx.agentRun.findFirst({ where: { id: runId, userId } });
    if (!own) return { kind: "late" };
    const latest = await tx.agentRun.findFirst({
      where: { userId, conversationId, triggerMessageId: own.triggerMessageId },
      orderBy: { id: "desc" },
      include: { toolCalls: { select: { kind: true, status: true } } },
    });
    if (!latest || (latest.status !== "queued" && latest.status !== "running"))
      return { kind: "late" };
    const wrote = latest.toolCalls.some(
      (call) => call.kind !== "read" && (call.status === "ok" || call.status === "pending"),
    );
    const unread = latest.status === "queued" && latest.heartbeatAt === null;
    if (!unread && wrote) return { kind: "late" };
    await tx.message.update({ where: { id }, data: { text } });
    if (unread) return { kind: "updated" };
    const next = await tx.agentRun.create({
      data: {
        userId,
        conversationId,
        triggerMessageId: latest.triggerMessageId,
        variantOf: latest.variantOf,
        providerId: latest.providerId,
        model: latest.model,
      },
      select: { id: true },
    });
    await tx.agentRun.update({ where: { id: latest.id }, data: { supersededBy: next.id } });
    return { kind: "restarted", stale: latest.id, runId: next.id };
  });
}

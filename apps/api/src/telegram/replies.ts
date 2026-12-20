import { type CardReplyPart, cardReplyPart } from "@mosaic/agent";
import type { Database } from "@mosaic/core";

/** every lookup is scoped to the owner in context */
export interface RepliedPlace {
  conversationId: string;
  /** the message of the talk; null when only the moment is known */
  messageId: string | null;
  at: Date;
  /** a notice that belongs to no message of a talk: it does not pull the owner out of another chat */
  byTime: boolean;
  toolCallId: string | null;
}

async function placeOfRun(
  prisma: Database,
  runId: string,
): Promise<Pick<RepliedPlace, "conversationId" | "messageId" | "at"> | null> {
  const run = await prisma.agentRun.findFirst({
    where: { id: runId },
    select: {
      conversationId: true,
      triggerMessageId: true,
      createdAt: true,
      conversation: { select: { kind: true } },
    },
  });
  if (!run) return null;
  const at = run.createdAt;
  if (run.conversation.kind !== "job")
    return { conversationId: run.conversationId, messageId: run.triggerMessageId, at };
  // the result of a job is a message of another conversation that carries the run
  const delivered = await prisma.message.findFirst({
    where: { runId, conversation: { kind: { not: "job" } } },
    select: { id: true, conversationId: true },
  });
  if (delivered) return { conversationId: delivered.conversationId, messageId: delivered.id, at };
  const task = await prisma.backgroundTask.findFirst({
    where: { workConversationId: run.conversationId },
    select: { conversationId: true },
  });
  return task ? { conversationId: task.conversationId, messageId: null, at } : null;
}

export async function repliedPlace(
  prisma: Database,
  mainId: string,
  chatId: bigint,
  messageId: number,
): Promise<RepliedPlace | null> {
  const link = await prisma.telegramRunMessage.findFirst({
    where: { chatId, messageId },
    select: { runId: true, toolCallId: true },
  });
  if (link) {
    const place = await placeOfRun(prisma, link.runId);
    return place && { ...place, byTime: false, toolCallId: link.toolCallId };
  }
  const notice = await prisma.notification.findFirst({
    where: { telegramMessageId: BigInt(messageId) },
    select: { createdAt: true },
  });
  const loose = { messageId: null, byTime: true, toolCallId: null };
  if (notice) return { ...loose, conversationId: mainId, at: notice.createdAt };
  const task = await prisma.backgroundTask.findFirst({
    where: { telegramMessageId: messageId },
    select: { conversationId: true, createdAt: true },
  });
  return task && { ...loose, conversationId: task.conversationId, at: task.createdAt };
}

/** The message that stands for the place: its own, or the last one said by that moment */
export async function anchorOf(prisma: Database, place: RepliedPlace): Promise<string | null> {
  if (place.messageId !== null) return place.messageId;
  const last = await prisma.message.findFirst({
    where: { conversationId: place.conversationId, createdAt: { lte: place.at } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  return last?.id ?? null;
}

/** set when the reply answers a card that still waits in this conversation */
export async function repliedCard(
  prisma: Database,
  mainId: string,
  conversationId: string,
  chatId: bigint,
  messageId: number,
): Promise<CardReplyPart | null> {
  const place = await repliedPlace(prisma, mainId, chatId, messageId);
  if (!place?.toolCallId || place.conversationId !== conversationId) return null;
  const call = await prisma.toolCall.findFirst({
    where: { id: place.toolCallId, status: "pending", kind: { in: ["write", "destructive"] } },
    select: { id: true, name: true, input: true },
  });
  return call && cardReplyPart(call);
}

/** The module draft that still waits and whose card this message showed; a message of several names none */
export async function repliedDraft(prisma: Database, messageId: number) {
  const [draft, another] = await prisma.moduleDraft.findMany({
    where: {
      telegramMessageIds: { has: BigInt(messageId) },
      status: "pending",
      expiresAt: { gt: new Date() },
    },
    select: { id: true, moduleSlug: true, name: true, kind: true, payload: true },
    take: 2,
  });
  return draft && !another ? draft : null;
}

/** The words of the notification this message delivered */
export function repliedNotice(
  prisma: Database,
  messageId: number,
): Promise<{ title: string; body: string } | null> {
  return prisma.notification.findFirst({
    where: { telegramMessageId: BigInt(messageId) },
    select: { title: true, body: true },
  });
}

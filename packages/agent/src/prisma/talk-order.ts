import type { Database, Transaction } from "@mosaic/core";
import type { Message } from "@mosaic/db";
import { inTurnOrder, type Spoken } from "../turn-order.ts";

/** The message that started each run of this conversation among those named by the messages */
export async function turnTriggers(
  prisma: Database | Transaction,
  conversationId: string,
  messages: readonly Spoken[],
): Promise<Map<string, string>> {
  const ids = [...new Set(messages.flatMap((message) => message.runId ?? []))];
  if (ids.length === 0) return new Map();
  const runs = await prisma.agentRun.findMany({
    where: { conversationId, id: { in: ids } },
    select: { id: true, triggerMessageId: true },
  });
  return new Map(runs.map((run) => [run.id, run.triggerMessageId]));
}

export const inTalkOrder = async <T extends Spoken & { role: string }>(
  prisma: Database | Transaction,
  conversationId: string,
  messages: readonly T[],
): Promise<T[]> => inTurnOrder(messages, await turnTriggers(prisma, conversationId, messages));

/** What was said last as the talk went, which is not always the message stored last */
export async function lastOfTalk(
  prisma: Database,
  conversationId: string,
): Promise<Message | null> {
  const newest = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { id: "desc" },
    take: 20,
  });
  return (await inTalkOrder(prisma, conversationId, newest)).at(-1) ?? null;
}

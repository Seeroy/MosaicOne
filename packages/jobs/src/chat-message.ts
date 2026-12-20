import type { Transaction, Database } from "@mosaic/core";
import type { Prisma } from "@mosaic/db";

export const NOTIFICATION_BODY_CHARS = 1500;

type Unplaced = Omit<Prisma.MessageUncheckedCreateInput, "partId" | "role"> & {
  conversationId: string;
};

/** joins the current part of the conversation (ADR-0048) */
export async function postToChat(
  prisma: Database | Transaction,
  message: Unplaced,
  now: Date = new Date(),
): Promise<void> {
  const { partId } = await prisma.conversation.findUniqueOrThrow({
    where: { id: message.conversationId },
    select: { partId: true },
  });
  await prisma.message.create({ data: { ...message, partId, role: "assistant" } });
  await prisma.conversation.update({
    where: { id: message.conversationId },
    data: { updatedAt: now },
  });
}

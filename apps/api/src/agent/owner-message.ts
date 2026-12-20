import { partForOwnerMessage, partOfRun } from "@mosaic/agent/parts";
import { runToJoin, waitsForTurn } from "@mosaic/agent/run-queue";
import { attachToProjectOf } from "@mosaic/artifacts";
import { type Database, RequestContext, toJson } from "@mosaic/core";
import type { Conversation } from "@mosaic/db";
import type { AttachmentPart } from "@mosaic/media";

/** who the owner wrote through; `decision` is the answer to a card */
export type SendChannel = "web" | "miniapp" | "telegram" | "decision";

export type ExtraPart = Readonly<Record<string, string | number>>;

const titleOf = (text: string): string => {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length <= 60 ? line : `${line.slice(0, 57).trimEnd()}...`;
};

/** the message, the run that will answer it and what they change in the conversation, in one transaction */
export function storeOwnerMessage(
  prisma: Database,
  conversation: Pick<Conversation, "id" | "kind" | "title" | "archivedAt">,
  input: {
    text: string;
    channel: SendChannel;
    files: readonly AttachmentPart[];
    extraParts: readonly ExtraPart[];
    continuesRunId: string | undefined;
  },
): Promise<{ messageId: string; runId: string; startedPartId: string | null; queued: boolean }> {
  const { text, channel, files, continuesRunId } = input;
  const conversationId = conversation.id;
  const parts = [...files, ...input.extraParts];
  const userId = RequestContext.userId();
  return prisma.$transaction(async (tx) => {
    // messages of one conversation line up here, and so does the worker that takes a run
    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    let part: { partId: string | null; startedId: string | null } = {
      partId: null,
      startedId: null,
    };
    if (conversation.kind === "main")
      part =
        continuesRunId === undefined
          ? await partForOwnerMessage(tx, conversationId)
          : {
              partId: await partOfRun(tx, conversationId, continuesRunId),
              startedId: null,
            };
    // a message written before its run started is answered together with the one waiting there
    const joined = await runToJoin(tx, conversationId, { channel, partId: part.partId, parts });
    const message = await tx.message.create({
      data: {
        userId,
        conversationId,
        partId: part.partId,
        role: "user",
        channel,
        text,
        ...(parts.length > 0 && { parts: toJson(parts) }),
      },
      select: { id: true },
    });
    // the artifact now knows the message it came with
    if (files.length > 0) {
      await tx.artifact.updateMany({
        where: { id: { in: files.map((file) => file.artifactId) } },
        data: { messageId: message.id, conversationId },
      });
      await attachToProjectOf(
        tx,
        conversationId,
        files.map((file) => file.artifactId),
      );
    }
    const runId =
      joined ??
      (
        await tx.agentRun.create({
          data: { userId, conversationId, triggerMessageId: message.id },
          select: { id: true },
        })
      ).id;
    await tx.message.update({ where: { id: message.id }, data: { runId } });
    await tx.conversation.update({
      where: { id: conversationId },
      data: {
        updatedAt: new Date(),
        // who writes has seen what came before
        readAt: new Date(),
        // a chat is named by its first message until the `fast` role or the owner names it better
        ...(conversation.kind === "chat" &&
          conversation.title === null && {
            title: titleOf(text || (files[0]?.name ?? "")),
            titleAuto: true,
          }),
        // writing into an archived chat brings it back
        ...(conversation.archivedAt !== null && { archivedAt: null }),
      },
    });
    const queued = await waitsForTurn(tx, conversationId, runId);
    return { messageId: message.id, runId, startedPartId: part.startedId, queued };
  });
}

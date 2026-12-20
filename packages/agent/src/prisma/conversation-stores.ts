import { type Database, RequestContext } from "@mosaic/core";
import { attachmentsOf, historyNote } from "@mosaic/media";
import type { ConversationStore, HistoryMessage, SummaryStore } from "../ports.ts";
import { replyNotes } from "../reply-notes.ts";
import { screenNote } from "../screen.ts";
import type { LoadedToolStore } from "../tool-shelf.ts";
import { inTurnOrder, turnOf } from "../turn-order.ts";
import { turnTriggers } from "./talk-order.ts";

/** What comes after the last summarized message, by the order of the talk */
function since<T extends { id: string }>(said: T[], upTo: string | undefined): T[] {
  if (upTo === undefined) return said;
  const at = said.findIndex((message) => message.id === upTo);
  return at === -1 ? said.filter((message) => message.id > upTo) : said.slice(at + 1);
}

export class PrismaConversations implements ConversationStore {
  constructor(private readonly prisma: Database) {}

  async history(
    conversationId: string,
    options: Parameters<ConversationStore["history"]>[1],
  ): Promise<HistoryMessage[]> {
    // uuid v7 ids sort by time, so "before this message" is an id comparison
    const rows = await this.prisma.message.findMany({
      where: {
        conversationId,
        ...(options.partId !== undefined && { partId: options.partId }),
        // an answer given while this message waited is stored after it
        OR: [
          { id: { lt: options.beforeMessageId } },
          { id: { gt: options.beforeMessageId }, role: "assistant" },
        ],
      },
      orderBy: { id: "desc" },
      take: options.limit,
      select: { id: true, role: true, text: true, parts: true, variantOf: true, runId: true },
    });
    // only the newest variant of a regenerated answer goes into history
    const newest = new Map<string, string>();
    for (const row of rows) {
      const group = row.variantOf ?? row.id;
      if (row.role === "assistant" && !newest.has(group)) newest.set(group, row.id);
    }
    const triggers = await turnTriggers(this.prisma, conversationId, rows);
    const said = inTurnOrder(rows, triggers).filter(
      (row) => turnOf(row, triggers) < options.beforeMessageId,
    );
    return since(said, options.afterMessageId)
      .filter((row) => row.role !== "assistant" || newest.get(row.variantOf ?? row.id) === row.id)
      .map((row) => {
        // files are not resent with every turn: the message keeps a line that names each one for read_attachment
        const note = historyNote(attachmentsOf(row.parts));
        return {
          id: row.id,
          role: row.role,
          text: [row.text, note, screenNote(row.parts), replyNotes(row.parts, { past: true })]
            .filter((part) => part !== "")
            .join("\n"),
        };
      })
      .filter((row) => row.text !== "");
  }

  async addAssistantMessage(
    message: Parameters<ConversationStore["addAssistantMessage"]>[0],
  ): Promise<{ id: string }> {
    // a run that answers again joins the group of the answer it replaces
    const run =
      message.runId === null
        ? null
        : await this.prisma.agentRun.findUnique({
            where: { id: message.runId },
            select: { variantOf: true, triggerMessageId: true, supersededBy: true },
          });
    const triggerId = message.triggerMessageId ?? run?.triggerMessageId;
    // read now, not when the run began: the owner may have joined its part to another one meanwhile
    const asked =
      triggerId === undefined
        ? null
        : await this.prisma.message.findUnique({
            where: { id: triggerId },
            select: { channel: true, partId: true },
          });
    const row = await this.prisma.message.create({
      data: {
        userId: RequestContext.userId(),
        conversationId: message.conversationId,
        runId: message.runId,
        partId: asked?.partId ?? null,
        ...(run?.variantOf && { variantOf: run.variantOf }),
        role: "assistant",
        channel: "agent",
        text: message.text,
      },
      select: { id: true },
    });
    // the run that answers the edited question anew replaces this answer, whatever of it was written
    if (run?.supersededBy)
      await this.prisma.agentRun.updateMany({
        where: { id: run.supersededBy, variantOf: null },
        data: { variantOf: run.variantOf ?? row.id },
      });
    await this.prisma.conversation.update({
      where: { id: message.conversationId },
      // an answer to a question from Telegram is read there
      data: {
        updatedAt: new Date(),
        ...(run && asked?.channel === "telegram" && { readAt: new Date() }),
      },
    });
    return row;
  }
}

/** the first part keeps its summary on the conversation, later ones on their own row */
export class PrismaSummaries implements SummaryStore {
  constructor(private readonly prisma: Database) {}

  async read(
    conversationId: string,
    partId: string | null,
  ): Promise<{ text: string; upTo: string } | null> {
    const select = { summary: true, summaryUpTo: true } as const;
    const row =
      partId === null
        ? await this.prisma.conversation.findUnique({ where: { id: conversationId }, select })
        : await this.prisma.conversationPart.findFirst({
            where: { id: partId, conversationId },
            select,
          });
    return row?.summary && row.summaryUpTo ? { text: row.summary, upTo: row.summaryUpTo } : null;
  }

  async save(
    conversationId: string,
    partId: string | null,
    summary: { text: string; upTo: string },
  ): Promise<void> {
    const data = { summary: summary.text, summaryUpTo: summary.upTo };
    if (partId === null) {
      await this.prisma.conversation.update({ where: { id: conversationId }, data });
      return;
    }
    // many: a part that was joined to the previous one while the summary was written is gone
    await this.prisma.conversationPart.updateMany({ where: { id: partId, conversationId }, data });
  }
}

/** like the summaries: the first part keeps them on the conversation, later ones on their own row */
export class PrismaLoadedTools implements LoadedToolStore {
  constructor(private readonly prisma: Database) {}

  async read(conversationId: string, partId: string | null): Promise<string[]> {
    const select = { toolGroups: true } as const;
    const row =
      partId === null
        ? await this.prisma.conversation.findUnique({ where: { id: conversationId }, select })
        : await this.prisma.conversationPart.findFirst({
            where: { id: partId, conversationId },
            select,
          });
    return row?.toolGroups ?? [];
  }

  async save(conversationId: string, partId: string | null, groups: string[]): Promise<void> {
    const data = { toolGroups: groups };
    if (partId === null) {
      await this.prisma.conversation.update({ where: { id: conversationId }, data });
      return;
    }
    await this.prisma.conversationPart.updateMany({ where: { id: partId, conversationId }, data });
  }
}

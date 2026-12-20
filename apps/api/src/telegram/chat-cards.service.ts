import {
  AgentErrors,
  artifactRefOf,
  cardReplyOf,
  DRAFT_EDIT,
  draftReplyOf,
  parseCardGroup,
  QuestionInputSchema,
} from "@mosaic/agent";
import { PrismaToolCalls } from "@mosaic/agent/tool-calls";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  InjectRedis,
  RequestContext,
} from "@mosaic/core";
import type { DecisionResult, GroupDecision, Replaced } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { ToolCallsService } from "../agent/tool-calls.service.ts";
import { CaptureErrors } from "../capture/capture.errors.ts";
import { armDeletion, takeArm } from "./arming.ts";
import { TelegramDraftsService } from "./drafts.service.ts";

const GONE: DecisionResult = { outcome: "gone", continuationRunId: null };

/** a card pressed twice or decided elsewhere is "gone", not a failure */
const settled = (error: unknown): DecisionResult => {
  if (
    error instanceof AppError &&
    (error.code === AgentErrors.TOOL_CALL_NOT_PENDING || error.code === CommonErrors.NOT_FOUND)
  )
    return GONE;
  throw error;
};

/** the cards of calls in the private chat, each method runs inside the owner's context */
@Injectable()
export class ChatCards {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly toolCalls: ToolCallsService,
    private readonly drafts: TelegramDraftsService,
  ) {}

  private pending(toolCallId: string) {
    return this.prisma.toolCall.findFirst({
      where: { id: toolCallId, userId: RequestContext.userId(), status: "pending" },
    });
  }

  async arm(userId: string, toolCallId: string): Promise<boolean> {
    const call = await this.pending(toolCallId);
    if (call?.kind !== "destructive") return false;
    await armDeletion(this.redis, userId, toolCallId, toolCallId);
    return true;
  }

  async decide(
    userId: string,
    toolCallId: string,
    approve: boolean,
    second: boolean,
  ): Promise<DecisionResult> {
    const call = await this.pending(toolCallId);
    if (!call) return GONE;
    // enforced here, not only by the buttons: a forged callback must not run a dangerous write
    if (approve && call.kind === "destructive") {
      const armed = second ? await takeArm(this.redis, userId, toolCallId) : null;
      if (armed === null) return { outcome: "unarmed", continuationRunId: null };
    }
    try {
      const { record, continuationRunId, continuationQueued } = await this.toolCalls.decide(
        toolCallId,
        approve,
        { fromTelegram: true },
      );
      const outcome =
        record.status === "ok" ? "ok" : record.status === "declined" ? "declined" : "error";
      const artifact = record.status === "ok" ? artifactRefOf(record.name, record.output) : null;
      return {
        outcome,
        ...(artifact && { artifactId: artifact.id }),
        continuationRunId,
        ...(continuationQueued && { continuationQueued }),
        ...(outcome === "error" && { code: CaptureErrors.ACTION_FAILED }),
      };
    } catch (error: unknown) {
      // refused before anything ran, such as a picture past the limit of the day
      if (error instanceof AppError && (await this.pending(toolCallId)))
        return {
          outcome: "refused",
          code: error.code,
          ...(error.params && { params: error.params }),
          continuationRunId: null,
        };
      return settled(error);
    }
  }

  async answer(toolCallId: string, optionIndexes: readonly number[]): Promise<DecisionResult> {
    const call = await this.pending(toolCallId);
    const question = call?.kind === "ask" ? QuestionInputSchema.safeParse(call.input) : null;
    if (!question?.success) return GONE;
    const choices = optionIndexes.flatMap((index) => question.data.options[index] ?? []);
    if (choices.length === 0 || choices.length !== optionIndexes.length) return GONE;
    try {
      const { continuationRunId, continuationQueued } = await this.toolCalls.answer(toolCallId, {
        choices,
      });
      return {
        outcome: "ok",
        continuationRunId,
        ...(continuationQueued && { continuationQueued }),
      };
    } catch (error: unknown) {
      return settled(error);
    }
  }

  /** the writes of one step that still wait, in the order the model made them */
  async group(userId: string, group: string) {
    const place = parseCardGroup(group);
    if (!place) return [];
    const rows = await this.prisma.toolCall.findMany({
      where: { ...place, userId, status: "pending", kind: "write" },
      orderBy: { createdAt: "asc" },
    });
    return new PrismaToolCalls(this.prisma).viewRows(rows);
  }

  /** "Yes to all": each card is confirmed like a press on its own button */
  async decideGroup(userId: string, group: string): Promise<GroupDecision> {
    const done: GroupDecision = { results: [] };
    for (const call of await this.group(userId, group))
      done.results.push({
        title: call.title,
        toolCallId: call.id,
        ...(await this.decide(userId, call.id, true, false)),
      });
    return done;
  }

  async undo(toolCallId: string): Promise<"ok" | "expired" | "gone"> {
    try {
      await this.toolCalls.undo(toolCallId);
      return "ok";
    } catch (error: unknown) {
      if (error instanceof AppError && error.code === AgentErrors.TOOL_CALL_NOT_UNDOABLE)
        return "expired";
      if (error instanceof AppError && error.code === CommonErrors.NOT_FOUND) return "gone";
      throw error;
    }
  }

  /** remembers the message that shows a card, so that a reply to it can ask for a change */
  async keepCard(
    userId: string,
    chatId: bigint,
    toolCallId: string,
    messageId: number,
  ): Promise<void> {
    const call = await this.prisma.toolCall.findFirst({
      where: { id: toolCallId },
      select: { runId: true },
    });
    if (!call) return;
    await this.prisma.telegramRunMessage.createMany({
      data: [{ userId, chatId, messageId, runId: call.runId, toolCallId }],
      skipDuplicates: true,
    });
  }

  /** what a run replaced because the owner's message was a reply to a card or a draft */
  async replacedBy(telegramId: bigint, runId: string): Promise<Replaced> {
    const nothing: Replaced = { stale: [], draft: null };
    const run = await this.prisma.agentRun.findFirst({
      where: { id: runId },
      select: { triggerMessageId: true },
    });
    if (!run) return nothing;
    const trigger = await this.prisma.message.findFirst({
      where: { id: run.triggerMessageId },
      select: { parts: true },
    });
    const card = cardReplyOf(trigger?.parts);
    if (card) {
      const replaced = await this.prisma.toolCall.findFirst({
        where: { id: card.toolCallId, status: { not: "pending" } },
        select: { id: true },
      });
      if (!replaced) return nothing;
      const shown = await this.prisma.telegramRunMessage.findMany({
        where: { chatId: telegramId, toolCallId: replaced.id },
        select: { messageId: true },
      });
      return { stale: shown.map((row) => row.messageId), draft: null };
    }
    const replied = draftReplyOf(trigger?.parts);
    if (!replied) return nothing;
    const edited = await this.prisma.toolCall.count({
      where: { runId, name: DRAFT_EDIT, status: "ok" },
    });
    if (edited === 0) return nothing;
    const row = await this.prisma.moduleDraft.findFirst({
      where: { id: replied.draftId },
      select: { telegramMessageIds: true },
    });
    return {
      stale: (row?.telegramMessageIds ?? []).map(Number),
      draft: await this.drafts.card(telegramId, replied.draftId),
    };
  }
}

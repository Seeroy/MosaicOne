import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  InjectRedis,
  isUniqueViolation,
  RequestContext,
  toJson,
  RateLimiter,
  takeAccountRate,
} from "@mosaic/core";
import { AgentErrors, exhaustedLimit } from "@mosaic/agent";
import { readAiDisabled } from "@mosaic/agent/ai-state";
import { type AttachmentPart, AttachmentService } from "@mosaic/media";
import { RedisEventSink, stopChannelOf } from "@mosaic/agent/redis";
import { waitsForTurn } from "@mosaic/agent/run-queue";
import { inTalkOrder } from "@mosaic/agent/talk-order";
import { Inject, Injectable } from "@nestjs/common";
import type { Queue } from "bullmq";
import type { Redis } from "ioredis";
import { type Rewritten, rewriteTelegramMessage } from "./message-edit.ts";
import { regenerationOf } from "./regeneration.ts";
import { AGENT_QUEUE } from "./agent.tokens.ts";
import { AiSettingsService } from "./ai-settings.service.ts";
import { ChatInsightsService } from "./chat-insights.service.ts";
import { previewOf } from "./chat-preview.ts";
import type { ThinkingLevel } from "@mosaic/sdk";
import type { ConversationMode } from "@mosaic/db";
import { withRunDetails } from "./conversation-history.ts";
import { type ExtraPart, type SendChannel, storeOwnerMessage } from "./owner-message.ts";

import { PROJECT_OF_CONVERSATION, toConversationView } from "./conversation-view.ts";

@Injectable()
export class ConversationsService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    @Inject(AGENT_QUEUE) private readonly queue: Queue,
    private readonly attachments: AttachmentService,
    private readonly settings: AiSettingsService,
    private readonly insights: ChatInsightsService,
  ) {}

  /** how many answers an account may ask for in an hour */
  private countRun(): Promise<void> {
    const gate = { prisma: this.prisma, limiter: new RateLimiter(this.redis) };
    return takeAccountRate(gate, RequestContext.userId(), "runs");
  }

  /** past a hub limit every request asks the owner first (spec 11.5) */
  private async assertConfirmed(conversationId: string, text: string): Promise<void> {
    const userId = RequestContext.userId();
    // with AI off nothing is spent, the run says so itself
    if (await readAiDisabled(this.prisma, userId)) return;
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { timezone: true },
    });
    const limit = await exhaustedLimit(this.prisma, userId, user.timezone);
    if (limit === null) return;
    const cost = await this.insights.requestCostRub(conversationId, text);
    throw new AppError(AgentErrors.AI_BUDGET_CONFIRM_REQUIRED, {
      // never worded as free: the smallest shown price is one kopeck
      params: {
        limit,
        ...(cost !== null && { costRub: Math.max(0.01, Math.ceil(cost * 100) / 100) }),
      },
    });
  }

  /** The one main conversation of the owner, created on first use (ADR-0012) */
  async main(): Promise<{ id: string }> {
    const existing = await this.prisma.conversation.findFirst({
      where: { kind: "main" },
      select: { id: true },
    });
    if (existing) return existing;
    try {
      return await this.prisma.conversation.create({
        data: { userId: RequestContext.userId(), kind: "main" },
        select: { id: true },
      });
    } catch (error: unknown) {
      // two first requests at once: the partial unique index lets one win
      if (!isUniqueViolation(error)) throw error;
      const winner = await this.prisma.conversation.findFirst({
        where: { kind: "main" },
        select: { id: true },
      });
      if (!winner) throw error;
      return winner;
    }
  }

  /** the main conversation is always among the live ones */
  async list(archived: boolean, projectId?: string) {
    const rows = await this.prisma.conversation.findMany({
      where: {
        kind: { in: ["main", "chat"] },
        archivedAt: archived ? { not: null } : null,
        ...(projectId !== undefined && { projectId }),
      },
      // pinned ones first, so an old one never falls off the end of the list
      orderBy: [{ pinnedAt: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" }],
      take: 200,
      include: {
        ...PROJECT_OF_CONVERSATION,
        messages: {
          orderBy: { id: "desc" },
          take: 1,
          select: { text: true, role: true, createdAt: true },
        },
        runs: { orderBy: { id: "desc" }, take: 1, select: { status: true } },
      },
    });
    return rows.map((row) => ({
      ...toConversationView(row),
      preview: previewOf(row.messages[0]?.text),
      failed: row.runs[0]?.status === "failed" || row.runs[0]?.status === "interrupted",
      unread:
        row.messages[0]?.role === "assistant" &&
        (row.readAt === null || row.messages[0].createdAt > row.readAt),
    }));
  }

  /** the place in the list stays */
  async markRead(conversationId: string): Promise<void> {
    const found = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { updatedAt: true },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { readAt: new Date(), updatedAt: found.updatedAt },
    });
  }

  async create(input: {
    mode: ConversationMode;
    title?: string | undefined;
    projectId?: string | undefined;
  }) {
    const project = input.projectId === undefined ? null : await this.liveProject(input.projectId);
    const created = await this.prisma.conversation.create({
      data: {
        userId: RequestContext.userId(),
        kind: "chat",
        mode: project?.mode ?? input.mode,
        ...(project && { projectId: project.id }),
        ...(input.title !== undefined && { title: input.title }),
      },
      include: PROJECT_OF_CONVERSATION,
    });
    return toConversationView(created);
  }

  async update(
    conversationId: string,
    input: {
      title?: string | null | undefined;
      mode?: ConversationMode | undefined;
      model?: { providerId: string; model: string } | null | undefined;
      thinking?: ThinkingLevel | null | undefined;
      webSearch?: boolean | undefined;
      archived?: boolean | undefined;
      pinned?: boolean | undefined;
      projectId?: string | null | undefined;
    },
  ) {
    const found = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: PROJECT_OF_CONVERSATION,
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    // only a chat moves or is pinned: the main conversation and the talks of jobs are neither
    if ((input.projectId !== undefined || input.pinned !== undefined) && found.kind !== "chat") {
      throw new AppError(CommonErrors.BAD_REQUEST);
    }
    const target = input.projectId ? await this.liveProject(input.projectId) : null;
    // the mode of a chat of a project is set on the project
    const fixed =
      input.projectId === undefined
        ? found.project?.deletedAt === null
          ? found.mode
          : null
        : (target?.mode ?? null);
    if (fixed !== null && input.mode !== undefined && input.mode !== fixed) {
      throw new AppError(CommonErrors.BAD_REQUEST);
    }
    const mode = target?.mode ?? input.mode;
    // filing or pinning a chat is not activity in it, so its time stays
    const filingOnly = Object.entries(input).every(
      ([key, value]) => key === "projectId" || key === "pinned" || value === undefined,
    );
    // the main conversation keeps its mode and the model of the role and cannot be archived
    const own = [input.mode, input.model, input.thinking, input.webSearch];
    if (found.kind === "main" && (input.archived === true || own.some((v) => v !== undefined))) {
      throw new AppError(CommonErrors.BAD_REQUEST);
    }
    // a foreign or missing connection is a 404 from here
    const chosen = input.model
      ? await this.settings.describeChat(input.model.providerId, input.model.model)
      : null;
    const updated = await this.prisma.conversation.update({
      where: { id: conversationId },
      data: {
        ...(input.title !== undefined && { title: input.title, titleAuto: false }),
        ...(mode !== undefined && { mode }),
        ...(input.projectId !== undefined && { projectId: input.projectId }),
        ...(filingOnly && { updatedAt: found.updatedAt }),
        ...(input.model !== undefined && {
          providerId: input.model?.providerId ?? null,
          model: input.model?.model ?? null,
          modelDetected: chosen ? toJson(chosen.detected) : {},
        }),
        ...(input.thinking !== undefined && { thinking: input.thinking }),
        ...(input.webSearch !== undefined && { webSearch: input.webSearch }),
        ...(input.archived !== undefined && { archivedAt: input.archived ? new Date() : null }),
        ...(input.pinned !== undefined && { pinnedAt: input.pinned ? new Date() : null }),
      },
      include: PROJECT_OF_CONVERSATION,
    });
    if (input.projectId !== undefined) {
      const from = found.project?.deletedAt === null ? found.project.title : null;
      RequestContext.auditNote({
        changes: [{ field: "project", from, to: target?.title ?? null }],
      });
    }
    return toConversationView(updated);
  }

  private async liveProject(projectId: string) {
    const found = await this.prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: { id: true, title: true, mode: true },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    return found;
  }

  async messages(conversationId: string, limit: number) {
    await this.assertOwned(conversationId);
    const rows = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { id: "desc" },
      take: limit,
    });
    return rows.toReversed();
  }

  /** the newest messages, or a window around the asked one when it is older */
  private async around(conversationId: string, messageId: string, limit: number) {
    await this.assertOwned(conversationId);
    const target = await this.prisma.message.findFirst({
      where: { id: messageId, conversationId },
      select: { id: true },
    });
    const newer = target
      ? await this.prisma.message.findMany({
          where: { conversationId, id: { gt: messageId } },
          orderBy: { id: "asc" },
          take: limit,
        })
      : [];
    if (newer.length < limit)
      return { messages: await this.messages(conversationId, limit), hasNewer: false };
    const older = await this.prisma.message.findMany({
      where: { conversationId, id: { lte: messageId } },
      orderBy: { id: "desc" },
      take: Math.ceil(limit / 2),
    });
    // a full page of newer ones plus the older half is over the limit, so something newer is always left out
    return {
      messages: [...older.toReversed(), ...newer.slice(0, limit - older.length)],
      hasNewer: true,
    };
  }

  async history(conversationId: string, limit: number, around?: string) {
    const { messages, hasNewer } =
      around === undefined
        ? { messages: await this.messages(conversationId, limit), hasNewer: false }
        : await this.around(conversationId, around, limit);
    const talk = await inTalkOrder(this.prisma, conversationId, messages);
    const details = await withRunDetails(this.prisma, conversationId, talk);
    const waiting = await this.waitingRuns(conversationId);
    return {
      hasNewer,
      toolCalls: details.toolCalls,
      messages: details.messages.map((message) => ({
        ...message,
        queued: message.role === "user" && waiting.has(message.runId ?? ""),
      })),
    };
  }

  /** the queued runs behind the one whose turn it is */
  private async waitingRuns(conversationId: string): Promise<Set<string>> {
    const unfinished = await this.prisma.agentRun.findMany({
      where: { conversationId, status: { in: ["queued", "running"] } },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    return new Set(unfinished.slice(1).map((run) => run.id));
  }

  /** rule 6: only queues the run, the answer streams from it; one run of a conversation goes at a time */
  async send(
    conversationId: string,
    text: string,
    channel: SendChannel,
    options: {
      /** artifacts the owner attached; each is checked to be theirs */
      attachmentIds?: readonly string[] | undefined;
      /** other parts of the message, such as the Telegram file of a voice message */
      extraParts?: readonly ExtraPart[] | undefined;
      /** the owner agreed to pay for this one although a limit is used up */
      overLimit?: boolean | undefined;
      /** the run whose card was decided: its part of the main conversation goes on */
      continuesRunId?: string | undefined;
    } = {},
  ): Promise<{ messageId: string; runId: string; startedPartId: string | null; queued: boolean }> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) throw new AppError(CommonErrors.NOT_FOUND);
    if (!options.overLimit) await this.assertConfirmed(conversationId, text);
    // the answer that follows a decided card is the rest of one already counted
    if (options.continuesRunId === undefined) await this.countRun();
    const files: AttachmentPart[] = await this.attachments.parts(options.attachmentIds ?? []);
    const created = await storeOwnerMessage(this.prisma, conversation, {
      text,
      channel,
      files,
      extraParts: options.extraParts ?? [],
      continuesRunId: options.continuesRunId,
    });
    await this.enqueue(created.runId);
    return created;
  }

  /** an edit of a message in Telegram: the answer still being written is stopped and written anew */
  async rewrite(telegramMessageId: number, text: string): Promise<Rewritten> {
    await this.countRun();
    const rewritten = await rewriteTelegramMessage(this.prisma, telegramMessageId, text);
    if (rewritten.kind === "restarted") {
      await this.stop(rewritten.stale);
      await this.enqueue(rewritten.runId);
    }
    return rewritten;
  }

  /** a new run for the last owner message; refused when the first run changed something */
  async regenerate(
    conversationId: string,
    model?: { providerId: string; model: string },
    overLimit = false,
  ): Promise<{ messageId: string; runId: string; queued: boolean }> {
    await this.assertOwned(conversationId);
    // a foreign or missing connection is a 404 before anything is queued
    if (model) await this.settings.describeChat(model.providerId, model.model);
    const { last, previous, unanswered } = await regenerationOf(this.prisma, conversationId);
    if (!overLimit) await this.assertConfirmed(conversationId, "");
    await this.countRun();
    const run = await this.prisma.agentRun.create({
      data: {
        userId: RequestContext.userId(),
        conversationId,
        triggerMessageId: previous.triggerMessageId,
        ...(!unanswered && { variantOf: last.variantOf ?? last.id }),
        ...(model && { providerId: model.providerId, model: model.model }),
      },
      select: { id: true },
    });
    await this.enqueue(run.id);
    const queued = await waitsForTurn(this.prisma, conversationId, run.id);
    return { messageId: previous.triggerMessageId, runId: run.id, queued };
  }

  /** a redelivered job is ignored by the executor, a run whose turn has not come is delivered again by the worker */
  private async enqueue(runId: string): Promise<void> {
    await this.queue.add(
      "run",
      { runId },
      { jobId: runId, removeOnComplete: true, removeOnFail: 100 },
    );
  }

  /** The run of a conversation whose turn it is, and the newest one when it was cut short */
  async latestRun(
    conversationId: string,
  ): Promise<{ activeRunId: string | null; interruptedRunId: string | null }> {
    const going = await this.prisma.agentRun.findFirst({
      where: { conversationId, status: { in: ["queued", "running"] } },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    const newest = await this.prisma.agentRun.findFirst({
      where: { conversationId },
      orderBy: { id: "desc" },
      select: { id: true, status: true },
    });
    return {
      activeRunId: going?.id ?? null,
      interruptedRunId: newest?.status === "interrupted" ? newest.id : null,
    };
  }

  async run(runId: string) {
    const run = await this.prisma.agentRun.findUnique({
      where: { id: runId },
      include: { toolCalls: { orderBy: { createdAt: "asc" } } },
    });
    if (!run) throw new AppError(CommonErrors.NOT_FOUND);
    return run;
  }

  /** Stops a run: one that has not started never will, one that is running gets the signal */
  async stop(runId: string): Promise<void> {
    const run = await this.run(runId);
    if (run.status === "queued") {
      const dropped = await this.prisma.agentRun.updateMany({
        where: { id: runId, status: "queued" },
        data: { status: "stopped", finishedAt: new Date() },
      });
      // no worker has taken it, so nobody else tells those who wait for it
      if (dropped.count > 0 && run.heartbeatAt === null)
        await new RedisEventSink(this.redis).publish(runId, {
          type: "run.finished",
          status: "stopped",
          messageText: "",
        });
    }
    if (run.status === "queued" || run.status === "running") {
      await this.redis.publish(stopChannelOf(runId), "stop");
    }
  }

  private async assertOwned(conversationId: string): Promise<void> {
    const found = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { id: true },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
  }
}

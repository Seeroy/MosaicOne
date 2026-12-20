import { JOB_DIGEST } from "@mosaic/agent";
import { PrismaToolCalls } from "@mosaic/agent/tool-calls";
import { followRun, streamKey } from "@mosaic/agent/redis";
import { lastOfTalk } from "@mosaic/agent/talk-order";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  InjectRedis,
  runAsSystem,
} from "@mosaic/core";
import { NO_UPDATE } from "@mosaic/jobs";
import type { ChatEvent, OwedRun, ShownView } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { ConversationsService } from "../agent/conversations.service.ts";
import { askedWith } from "../agent/regeneration.ts";
import { pendingEvent, toChatEvent } from "./chat-events.ts";
import { replayRun } from "./chat-replay.ts";
import { ChatViews } from "./chat-views.service.ts";

/** an answer older than this is no longer news */
const OWED_FOR_MS = 24 * 60 * 60 * 1000;

export interface JobResult {
  reply: string;
  views: ShownView[];
  cards: Array<Extract<ChatEvent, { type: "tool.pending" }>>;
  /** files the run of the job made */
  artifactIds: string[];
}

/** runs of the agent as the bot follows them and reports what they left */
@Injectable()
export class ChatRuns {
  /** runs a chat of this process tells or has told; what is owed besides them was left by another process */
  private readonly claimed = new Set<string>();

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly conversations: ConversationsService,
    private readonly views: ChatViews,
  ) {}

  async jobResult(userId: string, jobRunId: string): Promise<JobResult | null> {
    const run = await this.prisma.jobRun.findFirst({
      where: { id: jobRunId, userId },
      select: { agentRunId: true },
    });
    if (!run?.agentRunId) return null;
    const agentRun = await this.prisma.agentRun.findFirst({
      where: { id: run.agentRunId, userId },
      select: { conversationId: true },
    });
    if (!agentRun) return null;
    const answer = await this.prisma.message.findFirst({
      where: { conversationId: agentRun.conversationId, role: "assistant" },
      orderBy: { id: "desc" },
      select: { text: true },
    });
    const rows = await this.prisma.toolCall.findMany({
      where: {
        runId: run.agentRunId,
        userId,
        OR: [{ status: "pending" }, { name: JOB_DIGEST, status: "ok" }],
      },
      orderBy: { createdAt: "asc" },
    });
    const calls = new PrismaToolCalls(this.prisma).viewRows(rows);
    const digest = calls.findLast((call) => call.name === JOB_DIGEST);
    const view = digest ? await this.views.shown(userId, digest.id) : null;
    const reply = answer?.text.trim() ?? "";
    const files = await this.prisma.artifact.findMany({
      where: { userId, jobRunId, deletedAt: null },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    return {
      artifactIds: files.map((file) => file.id),
      reply: reply.startsWith(NO_UPDATE) ? "" : reply,
      views: view ? [view] : [],
      cards: calls.filter((call) => call.status === "pending").map(pendingEvent),
    };
  }

  /** the writes a background task proposed and that still wait */
  async taskCards(userId: string, taskId: string): Promise<JobResult["cards"]> {
    const task = await this.prisma.backgroundTask.findFirst({
      where: { id: taskId, userId },
      select: { workConversationId: true },
    });
    if (!task) return [];
    const rows = await this.prisma.toolCall.findMany({
      where: { userId, status: "pending", run: { conversationId: task.workConversationId } },
      orderBy: { createdAt: "asc" },
    });
    return new PrismaToolCalls(this.prisma).viewRows(rows).map(pendingEvent);
  }

  /** the writes a run of the hub itself proposed and that still wait */
  async runCards(userId: string, runId: string): Promise<JobResult["cards"]> {
    const rows = await this.prisma.toolCall.findMany({
      where: { userId, status: "pending", runId },
      orderBy: { createdAt: "asc" },
    });
    return new PrismaToolCalls(this.prisma).viewRows(rows).map(pendingEvent);
  }

  /** the conversation whose last answer this run wrote, null when it cannot be written again */
  async regenerable(userId: string, runId: string): Promise<string | null> {
    const run = await this.prisma.agentRun.findFirst({
      where: { id: runId, userId },
      select: {
        conversationId: true,
        status: true,
        triggerMessageId: true,
        toolCalls: { select: { kind: true, status: true } },
      },
    });
    if (!run) return null;
    const wrote = run.toolCalls.some(
      (call) => call.kind !== "read" && (call.status === "ok" || call.status === "pending"),
    );
    const last = await lastOfTalk(this.prisma, run.conversationId);
    const answered = last?.role === "assistant" && last.runId === runId;
    // a run cut short before it said anything is asked again for the same message
    const cutShort =
      run.status === "interrupted" &&
      last?.role === "user" &&
      (await askedWith(this.prisma, run.triggerMessageId, last));
    return !wrote && (answered || cutShort) ? run.conversationId : null;
  }

  /** call inside the owner's context; a foreign run is a 404 */
  async expect(runId: string): Promise<void> {
    this.claimed.add(runId);
    await this.conversations.run(runId);
    await this.prisma.agentRun.update({ where: { id: runId }, data: { telegramWaits: true } });
  }

  async placed(runId: string, messageId: number): Promise<void> {
    await this.prisma.agentRun.updateMany({
      where: { id: runId },
      data: { telegramMessageId: messageId },
    });
  }

  release(runId: string): void {
    this.claimed.delete(runId);
  }

  /** call inside the owner's context; a foreign run is a 404 before anything is subscribed */
  async follow(runId: string, onEvent: (event: ChatEvent) => void): Promise<() => Promise<void>> {
    await this.conversations.run(runId);
    // a stream lives for an hour, after a longer outage the end is read from what the run stored
    if ((await this.redis.exists(streamKey(runId))) === 0) {
      const events = await replayRun(this.prisma, runId);
      if (events.length > 0) {
        for (const event of events) onEvent(event);
        return async () => undefined;
      }
    }
    const listener = this.redis.duplicate();
    const reader = this.redis.duplicate();
    const stop = await followRun(listener, reader, runId, "0", (stored) => {
      const event = toChatEvent(stored.event, runId);
      if (event) onEvent(event);
    });
    return async () => {
      await stop().catch(() => undefined);
      listener.disconnect();
      reader.disconnect();
    };
  }

  /** the claim stays: a pass that read the run before this must not tell it again */
  async ended(runId: string): Promise<void> {
    await this.prisma.agentRun.updateMany({
      where: { id: runId },
      data: { telegramWaits: false, telegramShown: true },
    });
  }

  /** The runs the chat has not finished telling and nobody here is telling, as after a restart */
  async owed(now: Date): Promise<Array<{ telegramId: bigint; run: OwedRun }>> {
    return runAsSystem(async () => {
      const rows = await this.prisma.agentRun.findMany({
        where: {
          telegramWaits: true,
          user: { blockedAt: null },
          OR: [{ finishedAt: null }, { finishedAt: { gt: new Date(now.getTime() - OWED_FOR_MS) } }],
        },
        orderBy: { id: "asc" },
        include: { user: { select: { telegramId: true } } },
      });
      const owed: Array<{ telegramId: bigint; run: OwedRun }> = [];
      for (const row of rows) {
        if (this.claimed.has(row.id)) continue;
        const asked = await this.prisma.message.findFirst({
          where: { id: row.triggerMessageId, userId: row.userId, channel: "telegram" },
          select: { text: true },
        });
        const project = await this.prisma.project.findFirst({
          where: { userId: row.userId, topicConversationId: row.conversationId, deletedAt: null },
          select: { topicThreadId: true },
        });
        owed.push({
          telegramId: row.user.telegramId,
          run: {
            runId: row.id,
            queued: row.status === "queued",
            ...(asked && { source: asked.text }),
            ...(row.telegramMessageId !== null && { placeholder: row.telegramMessageId }),
            ...(project?.topicThreadId != null && { topicThreadId: project.topicThreadId }),
          },
        });
      }
      return owed;
    });
  }

  /** stops the given run, or the one going in the conversation `current` names */
  async stop(runId: string | null, current: () => Promise<string>): Promise<boolean> {
    try {
      if (runId !== null) {
        await this.conversations.stop(runId);
        return true;
      }
      const conversationId = await current();
      // the one going now; messages that wait are answered after it
      const running = await this.prisma.agentRun.findFirst({
        where: { conversationId, status: { in: ["queued", "running"] } },
        orderBy: { id: "asc" },
        select: { id: true },
      });
      if (!running) return false;
      await this.conversations.stop(running.id);
      return true;
    } catch (error: unknown) {
      if (error instanceof AppError && error.code === CommonErrors.NOT_FOUND) return false;
      throw error;
    }
  }

  /** the messages of the private chat that belong to a run, so a reply can continue its part */
  async keepMessages(
    userId: string,
    chatId: bigint,
    runId: string,
    messageIds: readonly number[],
  ): Promise<void> {
    const run = await this.prisma.agentRun.findFirst({
      where: { id: runId },
      select: { conversation: { select: { kind: true } } },
    });
    if (run?.conversation.kind !== "main") return;
    await this.prisma.telegramRunMessage.createMany({
      data: messageIds.map((messageId) => ({ userId, chatId, messageId, runId })),
      skipDuplicates: true,
    });
  }
}

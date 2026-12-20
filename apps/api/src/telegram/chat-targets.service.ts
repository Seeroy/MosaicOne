import { AgentErrors, draftReplyPart, noticeReplyPart } from "@mosaic/agent";
import { continuePartOf, startPart } from "@mosaic/agent/parts";
import { AppError, type Database, InjectPrisma, InjectRedis, recordAudit } from "@mosaic/core";
import type { Project } from "@mosaic/db";
import { ModuleManager } from "@mosaic/module-runtime";
import {
  type ContinuedPart,
  currentTopic,
  type FreshPart,
  type MessageOrigin,
} from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { ConfirmationService } from "../agent/confirmation.service.ts";
import { ConversationPartsService } from "../agent/conversation-parts.service.ts";
import { ConversationsService } from "../agent/conversations.service.ts";
import type { ExtraPart } from "../agent/owner-message.ts";
import type { OwnerSettings } from "../auth/owner-settings.ts";
import { formatDay } from "./chat-time.ts";
import { anchorOf, repliedCard, repliedDraft, repliedNotice, repliedPlace } from "./replies.ts";

const ACTIVE_CHAT_KEY = (userId: string): string => `tg:chat:${userId}`;
/** marks words somebody else wrote, which "auto" keeps its cards for (ADR-0047) */
const FORWARDED_PART = { type: "forwarded" } as const;

type TopicProject = Pick<Project, "id" | "mode" | "updatedAt">;

/** which conversation and which part of it a message of the private chat goes to */
@Injectable()
export class ChatTargets {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly conversations: ConversationsService,
    private readonly confirmation: ConfirmationService,
    private readonly parts: ConversationPartsService,
    private readonly modules: ModuleManager,
  ) {}

  /** the live project whose topic the update being handled was written in */
  async topicProject(userId: string): Promise<Project | null> {
    const topic = currentTopic();
    if (!topic) return null;
    return this.prisma.project.findFirst({
      where: { userId, topicThreadId: topic.threadId, deletedAt: null },
    });
  }

  /** a new one when the chat of the topic was archived or moved away */
  private async topicConversation(userId: string, project: Project): Promise<string> {
    if (project.topicConversationId !== null) {
      const found = await this.prisma.conversation.findFirst({
        where: { id: project.topicConversationId, projectId: project.id, archivedAt: null },
        select: { id: true },
      });
      if (found) return found.id;
    }
    return this.newTopicChat(userId, project);
  }

  private async newTopicChat(userId: string, project: TopicProject): Promise<string> {
    const created = await this.conversations.create({ mode: project.mode, projectId: project.id });
    await this.prisma.project.update({
      where: { id: project.id },
      // the order of the projects follows the owner's changes, not the bot's bookkeeping
      data: { topicConversationId: created.id, updatedAt: project.updatedAt },
    });
    await this.audit(userId, "conversation.create", created.id);
    return created.id;
  }

  /** the chat of the topic written in; outside topics the chat /new started, or the main one */
  async active(userId: string): Promise<string> {
    const project = await this.topicProject(userId);
    if (project) return this.topicConversation(userId, project);
    const chosen = await this.redis.get(ACTIVE_CHAT_KEY(userId));
    if (chosen) {
      const found = await this.prisma.conversation.findFirst({
        where: { id: chosen, archivedAt: null },
        select: { id: true },
      });
      if (found) return found.id;
    }
    return (await this.conversations.main()).id;
  }

  async switchChat(userId: string, target: "new" | "main"): Promise<void> {
    const project = await this.topicProject(userId);
    if (project) {
      if (target === "main") return;
      await this.confirmation.resetConfirmation(await this.active(userId));
      await this.newTopicChat(userId, project);
      return;
    }
    if (target === "main") {
      await this.redis.del(ACTIVE_CHAT_KEY(userId));
      return;
    }
    // a new talk begins, so the one left behind asks again
    await this.confirmation.resetConfirmation(await this.active(userId));
    const created = await this.conversations.create({ mode: "hub" });
    await this.redis.set(ACTIVE_CHAT_KEY(userId), created.id);
  }

  /** a reply to something of the main conversation goes on with its part, also from a /new chat (ADR-0048) */
  async continueFrom(
    owner: OwnerSettings,
    telegramId: bigint,
    messageId: number,
  ): Promise<ContinuedPart | null> {
    // a reply inside the topic of a project stays with the project
    if (await this.topicProject(owner.id)) return null;
    const main = await this.conversations.main();
    const away = (await this.active(owner.id)) !== main.id;
    const place = await repliedPlace(this.prisma, main.id, telegramId, messageId);
    if (place?.conversationId !== main.id || (away && place.byTime)) return null;
    const anchor = await anchorOf(this.prisma, place);
    if (anchor === null) return null;
    try {
      const { partId, moved } = await continuePartOf(this.prisma, main.id, anchor);
      if (away) await this.redis.del(ACTIVE_CHAT_KEY(owner.id));
      if (!moved) return away ? { since: null, backToMain: true } : null;
      await this.audit(owner.id, "conversation.continue-part", main.id);
      const started =
        partId === null
          ? await this.prisma.conversation.findFirst({ where: { id: main.id } })
          : await this.prisma.conversationPart.findFirst({ where: { id: partId } });
      return { since: started && formatDay(started.createdAt, owner), backToMain: away };
    } catch (error: unknown) {
      // an answer is being written: the message itself will be told so
      if (error instanceof AppError && error.code === AgentErrors.CONVERSATION_BUSY) return null;
      throw error;
    }
  }

  /** "/fresh": back to the main conversation and into a new part of it */
  async startFresh(userId: string): Promise<FreshPart> {
    await this.redis.del(ACTIVE_CHAT_KEY(userId));
    const main = await this.conversations.main();
    try {
      const { partId, started } = await startPart(this.prisma, main.id);
      if (!started || partId === null) return { kind: "already" };
      await this.audit(userId, "conversation.new-part", main.id);
      return { kind: "started", partId };
    } catch (error: unknown) {
      if (error instanceof AppError && error.code === AgentErrors.CONVERSATION_BUSY)
        return { kind: "busy" };
      throw error;
    }
  }

  async rejoinPart(userId: string, partId: string): Promise<"ok" | "gone"> {
    const main = await this.conversations.main();
    try {
      await this.parts.rejoinPrevious(main.id, partId);
    } catch (error: unknown) {
      if (error instanceof AppError && error.code === AgentErrors.CONVERSATION_PART_MOVED)
        return "gone";
      throw error;
    }
    await this.redis.del(ACTIVE_CHAT_KEY(userId));
    await this.audit(userId, "conversation.rejoin-part", main.id);
    return "ok";
  }

  /** the parts a message of the owner gets from where and how it was written */
  async originParts(
    telegramId: bigint,
    conversationId: string,
    origin: MessageOrigin,
  ): Promise<ExtraPart[]> {
    const replied =
      origin.repliedTo === undefined
        ? null
        : await this.repliedPart(telegramId, conversationId, origin.repliedTo);
    return [
      // which message of the chat this is, so that an edit of it can be followed
      ...(origin.messageId === undefined
        ? []
        : [{ type: "telegram", messageId: origin.messageId }]),
      ...(origin.forwarded ? [FORWARDED_PART] : []),
      ...(replied ? [replied] : []),
    ];
  }

  /** the card or draft that still waits, or the words of a notification */
  private async repliedPart(
    telegramId: bigint,
    conversationId: string,
    messageId: number,
  ): Promise<ExtraPart | null> {
    const main = await this.conversations.main();
    const card = await repliedCard(this.prisma, main.id, conversationId, telegramId, messageId);
    if (card) return card;
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId },
      select: { mode: true },
    });
    const draft = conversation?.mode === "hub" ? await repliedDraft(this.prisma, messageId) : null;
    if (draft) {
      const entity = this.modules
        .contribution(draft.moduleSlug)
        ?.entities.find((item) => item.name === draft.name);
      return draftReplyPart({
        id: draft.id,
        module: draft.moduleSlug,
        entity: draft.name,
        kind: draft.kind,
        payload: draft.payload,
        schema: entity?.schema,
      });
    }
    const notice = await repliedNotice(this.prisma, messageId);
    return notice && noticeReplyPart(notice);
  }

  private audit(userId: string, action: string, conversationId: string): Promise<void> {
    return recordAudit(this.prisma, {
      userId,
      action,
      category: "chats",
      source: "telegram",
      actor: "owner",
      resourceType: "conversation",
      resourceId: conversationId,
      result: "success",
    });
  }
}

import { AgentErrors } from "@mosaic/agent";
import { readConfirmationLevel } from "@mosaic/agent/confirmation";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  InjectRedis,
  recordAudit,
  ThemeTokensSchema,
} from "@mosaic/core";
import { type Locale, toLocale } from "@mosaic/i18n";
import {
  readTelegramSettings,
  telegramWidgetsEnabled,
  writeTelegramSettings,
} from "@mosaic/instance";
import type { WidgetTheme } from "@mosaic/renderer";
import {
  type ActionToken,
  type ActiveConfirmation,
  type BackgroundAction,
  type BackgroundCard,
  type BackgroundPort,
  type ChatConfirmation,
  type ChatEvent,
  type ChatPort,
  type ChatArtifact,
  type ContinuedPart,
  type DecisionResult,
  type EditOutcome,
  type FreshPart,
  type GroupDecision,
  type HomePin,
  type MediaOutcome,
  type MessageOrigin,
  type OwedRun,
  type PinResult,
  type PressResult,
  type Replaced,
  type RunSpend,
  type SendOutcome,
  type ShownView,
  type SnoozePort,
  type SnoozePreset,
  type SpendDecision,
  type UpdateGuard,
} from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { ConfirmationService } from "../agent/confirmation.service.ts";
import { VoiceReplyService } from "../agent/voice-reply.service.ts";
import { ConversationsService } from "../agent/conversations.service.ts";
import { asTelegramOwner, telegramOwnerOf } from "./as-owner.ts";
import type { OwnerSettings } from "../auth/owner-settings.ts";
import { controlTask } from "./background-card.ts";
import { pendingEvent } from "./chat-events.ts";
import { ChatArtifacts } from "./chat-artifacts.service.ts";
import { ChatCards } from "./chat-cards.service.ts";
import { ChatMessages } from "./chat-messages.service.ts";
import { ChatRuns, type JobResult } from "./chat-runs.service.ts";
import { ChatTargets } from "./chat-targets.service.ts";
import { ChatViews } from "./chat-views.service.ts";
import { snoozeNotification } from "./snooze-notification.ts";
import { OverLimitService } from "./over-limit.service.ts";
import { readRunSpend } from "./run-spend.ts";

const UPDATE_KEY = (updateId: number): string => `tg:update:${updateId}`;
const UPDATE_TTL_SECONDS = 24 * 60 * 60;

/** the only identity is the verified Telegram id of the sender, every call runs in that owner's context */
@Injectable()
export class TelegramChatService implements ChatPort, SnoozePort, BackgroundPort, UpdateGuard {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly confirmation: ConfirmationService,
    private readonly spoken: VoiceReplyService,
    private readonly overLimit: OverLimitService,
    private readonly targets: ChatTargets,
    private readonly messages: ChatMessages,
    private readonly views: ChatViews,
    private readonly cards: ChatCards,
    private readonly runs: ChatRuns,
    private readonly artifacts: ChatArtifacts,
    private readonly conversations: ConversationsService,
  ) {}

  edit(telegramId: bigint, messageId: number, text: string): Promise<EditOutcome> {
    return this.asOwner<EditOutcome>(telegramId, { kind: "late" }, async (owner) => {
      const rewritten = await this.conversations.rewrite(messageId, text);
      if (rewritten.kind === "updated" || rewritten.kind === "restarted")
        await recordAudit(this.prisma, {
          userId: owner.id,
          action: "conversation.edit-message",
          category: "chats",
          source: "telegram",
          actor: "owner",
          resourceType: "conversation",
          result: "success",
        });
      return rewritten.kind === "restarted"
        ? { kind: "restarted", runId: rewritten.runId }
        : rewritten;
    });
  }

  artifact(telegramId: bigint, artifactId: string): Promise<ChatArtifact> {
    return this.asOwner<ChatArtifact>(telegramId, { kind: "gone" }, () =>
      this.artifacts.file(artifactId),
    );
  }

  voiceReply(telegramId: bigint, runId: string) {
    return this.asOwner(telegramId, null, () => this.spoken.forRun(runId));
  }

  async claim(updateId: number): Promise<boolean> {
    return (
      (await this.redis.set(UPDATE_KEY(updateId), "1", "EX", UPDATE_TTL_SECONDS, "NX")) === "OK"
    );
  }

  private ownerOf(telegramId: bigint): Promise<OwnerSettings | null> {
    return telegramOwnerOf(this.prisma, telegramId);
  }

  private asOwner<T>(
    telegramId: bigint,
    fallback: T,
    work: (owner: OwnerSettings) => Promise<T>,
  ): Promise<T> {
    return asTelegramOwner(this.prisma, telegramId, fallback, work);
  }

  async localeOf(telegramId: bigint): Promise<Locale> {
    return toLocale((await this.ownerOf(telegramId))?.language);
  }

  widgetsEnabled(telegramId: bigint): Promise<boolean> {
    return this.asOwner(telegramId, false, (owner) =>
      telegramWidgetsEnabled(this.prisma, owner.id),
    );
  }

  widgetTheme(telegramId: bigint): Promise<WidgetTheme | undefined> {
    return this.asOwner(telegramId, undefined, async () => {
      const setting = await this.prisma.themeSetting.findFirst({ include: { theme: true } });
      const tokens = ThemeTokensSchema.safeParse(setting?.theme?.tokens);
      return tokens.success ? { dark: tokens.data.dark, light: tokens.data.light } : undefined;
    });
  }

  keepActions(telegramId: bigint, sourceId: string, actions: readonly ActionToken[]) {
    return this.asOwner(telegramId, undefined, (owner) =>
      this.views.keepActions(owner.id, sourceId, actions),
    );
  }

  press(telegramId: bigint, token: string): Promise<PressResult> {
    return this.asOwner<PressResult>(telegramId, { kind: "gone" }, (owner) =>
      this.views.press(owner.id, token, (text) => this.send(telegramId, text)),
    );
  }

  keepWidget(telegramId: bigint, widget: { sourceId: string; chatId: number; messageId: number }) {
    return this.asOwner(telegramId, undefined, (owner) => this.views.keepWidget(owner.id, widget));
  }

  widgetsOf(telegramId: bigint, sourceId: string) {
    return this.asOwner(telegramId, [], (owner) => this.views.widgetsOf(owner.id, sourceId));
  }

  viewBehind(telegramId: bigint, toolCallId: string): Promise<ShownView | null> {
    return this.asOwner<ShownView | null>(telegramId, null, (owner) =>
      this.views.behind(owner.id, toolCallId),
    );
  }

  pinView(telegramId: bigint, sourceId: string): Promise<PinResult> {
    return this.asOwner<PinResult>(telegramId, { kind: "gone" }, (owner) =>
      this.views.pin(owner, sourceId),
    );
  }

  unpinView(telegramId: bigint, pin: HomePin): Promise<void> {
    return this.asOwner(telegramId, undefined, (owner) => this.views.unpin(owner.id, pin));
  }

  jobResult(telegramId: bigint, jobRunId: string): Promise<JobResult | null> {
    return this.asOwner<JobResult | null>(telegramId, null, (owner) =>
      this.runs.jobResult(owner.id, jobRunId),
    );
  }

  taskCards(telegramId: bigint, taskId: string): Promise<JobResult["cards"]> {
    return this.asOwner<JobResult["cards"]>(telegramId, [], (owner) =>
      this.runs.taskCards(owner.id, taskId),
    );
  }

  runCards(telegramId: bigint, runId: string): Promise<JobResult["cards"]> {
    return this.asOwner<JobResult["cards"]>(telegramId, [], (owner) =>
      this.runs.runCards(owner.id, runId),
    );
  }

  control(
    telegramId: bigint,
    taskId: string,
    action: BackgroundAction,
  ): Promise<BackgroundCard | null> {
    return this.asOwner<BackgroundCard | null>(telegramId, null, (owner) =>
      controlTask(this.prisma, owner, taskId, action),
    );
  }

  inProjectTopic(telegramId: bigint): Promise<boolean> {
    return this.asOwner(
      telegramId,
      false,
      async (owner) => (await this.targets.topicProject(owner.id)) !== null,
    );
  }

  send(telegramId: bigint, text: string, origin: MessageOrigin = {}): Promise<SendOutcome> {
    return this.asOwner<SendOutcome>(telegramId, { kind: "busy" }, (owner) =>
      this.messages.send(owner, telegramId, text, origin),
    );
  }

  sendFiles(
    telegramId: bigint,
    input: Parameters<ChatPort["sendFiles"]>[1],
  ): Promise<MediaOutcome> {
    return this.asOwner<MediaOutcome>(telegramId, { kind: "busy" }, (owner) =>
      this.messages.sendFiles(owner, telegramId, input),
    );
  }

  sendVoice(
    telegramId: bigint,
    input: Parameters<ChatPort["sendVoice"]>[1],
  ): Promise<MediaOutcome> {
    return this.asOwner<MediaOutcome>(telegramId, { kind: "busy" }, (owner) =>
      this.messages.sendVoice(owner, telegramId, input),
    );
  }

  canRegenerate(telegramId: bigint, runId: string): Promise<boolean> {
    return this.asOwner(
      telegramId,
      false,
      async (owner) => (await this.runs.regenerable(owner.id, runId)) !== null,
    );
  }

  confirmSpend(telegramId: bigint, token: string, approve: boolean): Promise<SpendDecision> {
    return this.asOwner<SpendDecision>(telegramId, { kind: "gone" }, (owner) =>
      this.overLimit.answer(owner.id, token, approve),
    );
  }

  regenerate(telegramId: bigint, runId: string): Promise<MediaOutcome> {
    const refused: MediaOutcome = { kind: "rejected", code: AgentErrors.REGENERATE_NOT_ALLOWED };
    return this.asOwner<MediaOutcome>(telegramId, refused, async (owner) => {
      const conversationId = await this.runs.regenerable(owner.id, runId);
      if (conversationId === null) return refused;
      try {
        return await this.overLimit.start(owner.id, { kind: "regenerate", conversationId });
      } catch (error: unknown) {
        if (error instanceof AppError && error.code === AgentErrors.REGENERATE_NOT_ALLOWED)
          return refused;
        throw error;
      }
    });
  }

  follow(
    telegramId: bigint,
    runId: string,
    onEvent: (event: ChatEvent) => void,
  ): Promise<() => Promise<void>> {
    return this.asOwner(
      telegramId,
      async () => undefined,
      () => this.runs.follow(runId, onEvent),
    );
  }

  expectRun(telegramId: bigint, runId: string): Promise<void> {
    return this.asOwner(telegramId, undefined, () => this.runs.expect(runId));
  }

  runPlaced(telegramId: bigint, runId: string, messageId: number): Promise<void> {
    return this.asOwner(telegramId, undefined, () => this.runs.placed(runId, messageId));
  }

  releaseRun(telegramId: bigint, runId: string): Promise<void> {
    return this.asOwner(telegramId, undefined, async () => this.runs.release(runId));
  }

  runEnded(telegramId: bigint, runId: string): Promise<void> {
    return this.asOwner(telegramId, undefined, () => this.runs.ended(runId));
  }

  owedRuns(now: Date): Promise<Array<{ telegramId: bigint; run: OwedRun }>> {
    return this.runs.owed(now);
  }

  stop(telegramId: bigint, runId: string | null): Promise<boolean> {
    return this.asOwner(telegramId, false, (owner) =>
      this.runs.stop(runId, () => this.targets.active(owner.id)),
    );
  }

  arm(telegramId: bigint, toolCallId: string): Promise<boolean> {
    return this.asOwner(telegramId, false, (owner) => this.cards.arm(owner.id, toolCallId));
  }

  decide(
    telegramId: bigint,
    toolCallId: string,
    approve: boolean,
    options?: { second: boolean },
  ): Promise<DecisionResult> {
    const gone: DecisionResult = { outcome: "gone", continuationRunId: null };
    return this.asOwner(telegramId, gone, (owner) =>
      this.cards.decide(owner.id, toolCallId, approve, options?.second === true),
    );
  }

  groupCards(telegramId: bigint, group: string): Promise<JobResult["cards"]> {
    return this.asOwner<JobResult["cards"]>(telegramId, [], async (owner) =>
      (await this.cards.group(owner.id, group)).map(pendingEvent),
    );
  }

  decideGroup(telegramId: bigint, group: string): Promise<GroupDecision> {
    return this.asOwner<GroupDecision>(telegramId, { results: [] }, (owner) =>
      this.cards.decideGroup(owner.id, group),
    );
  }

  answer(
    telegramId: bigint,
    toolCallId: string,
    optionIndexes: readonly number[],
  ): Promise<DecisionResult> {
    const gone: DecisionResult = { outcome: "gone", continuationRunId: null };
    return this.asOwner(telegramId, gone, () => this.cards.answer(toolCallId, optionIndexes));
  }

  undo(telegramId: bigint, toolCallId: string): Promise<"ok" | "expired" | "gone"> {
    return this.asOwner<"ok" | "expired" | "gone">(telegramId, "gone", () =>
      this.cards.undo(toolCallId),
    );
  }

  keepCard(telegramId: bigint, toolCallId: string, messageId: number) {
    return this.asOwner(telegramId, undefined, (owner) =>
      this.cards.keepCard(owner.id, telegramId, toolCallId, messageId),
    );
  }

  replacedBy(telegramId: bigint, runId: string): Promise<Replaced> {
    const nothing: Replaced = { stale: [], draft: null };
    return this.asOwner(telegramId, nothing, () => this.cards.replacedBy(telegramId, runId));
  }

  activeConfirmation(telegramId: bigint): Promise<ActiveConfirmation | null> {
    return this.asOwner<ActiveConfirmation | null>(telegramId, null, async (owner) => {
      const conversationId = await this.targets.active(owner.id);
      const level = await readConfirmationLevel(this.prisma, conversationId);
      const { askBeforeWrite } = await this.confirmation.confirmationSettings();
      return { conversationId, level, askBeforeWrite };
    });
  }

  setAskBeforeWrite(telegramId: bigint, on: boolean): Promise<void> {
    return this.asOwner(telegramId, undefined, async (owner) => {
      const before = await this.confirmation.confirmationSettings();
      if (before.askBeforeWrite === on) return;
      await this.confirmation.setConfirmationSettings({ askBeforeWrite: on });
      await recordAudit(this.prisma, {
        userId: owner.id,
        action: "conversation.ask-before-write",
        category: "settings",
        source: "telegram",
        actor: "owner",
        resourceType: "user",
        resourceId: owner.id,
        result: "success",
      });
    });
  }

  setConfirmation(
    telegramId: bigint,
    conversationId: string,
    level: ChatConfirmation,
  ): Promise<boolean> {
    return this.asOwner(telegramId, false, async () => {
      try {
        // the id came back in a button: it counts only when the conversation is the sender's
        await this.confirmation.setConfirmation(conversationId, level);
        return true;
      } catch (error: unknown) {
        if (error instanceof AppError && error.code === CommonErrors.NOT_FOUND) return false;
        throw error;
      }
    });
  }

  confirmationOfRun(telegramId: bigint, runId: string): Promise<ChatConfirmation> {
    return this.asOwner<ChatConfirmation>(telegramId, "ask", async (owner) => {
      const run = await this.prisma.agentRun.findFirst({
        where: { id: runId, userId: owner.id },
        select: { conversationId: true },
      });
      return run ? readConfirmationLevel(this.prisma, run.conversationId) : "ask";
    });
  }

  spendOfRun(telegramId: bigint, runId: string): Promise<RunSpend | null> {
    return this.asOwner<RunSpend | null>(telegramId, null, async (owner) => {
      const { usage } = await readTelegramSettings(this.prisma, owner.id);
      return usage ? readRunSpend(this.prisma, owner.id, runId) : null;
    });
  }

  usageShown(telegramId: bigint): Promise<boolean> {
    return this.asOwner(telegramId, false, async (owner) => {
      return (await readTelegramSettings(this.prisma, owner.id)).usage;
    });
  }

  setUsageShown(telegramId: bigint, on: boolean): Promise<void> {
    return this.asOwner(telegramId, undefined, async (owner) => {
      const before = await readTelegramSettings(this.prisma, owner.id);
      if (before.usage === on) return;
      await writeTelegramSettings(this.prisma, owner.id, { ...before, usage: on });
      await recordAudit(this.prisma, {
        userId: owner.id,
        action: "telegram.settings",
        category: "settings",
        source: "telegram",
        actor: "owner",
        resourceType: "telegram",
        changes: [{ field: "usage", from: before.usage, to: on }],
        result: "success",
      });
    });
  }

  keepRunMessages(telegramId: bigint, runId: string, messageIds: readonly number[]) {
    return this.asOwner(telegramId, undefined, (owner) =>
      this.runs.keepMessages(owner.id, telegramId, runId, messageIds),
    );
  }

  continueFrom(telegramId: bigint, messageId: number): Promise<ContinuedPart | null> {
    return this.asOwner<ContinuedPart | null>(telegramId, null, (owner) =>
      this.targets.continueFrom(owner, telegramId, messageId),
    );
  }

  startFresh(telegramId: bigint): Promise<FreshPart> {
    return this.asOwner<FreshPart>(telegramId, { kind: "busy" }, (owner) =>
      this.targets.startFresh(owner.id),
    );
  }

  rejoinPart(telegramId: bigint, partId: string): Promise<"ok" | "gone"> {
    return this.asOwner<"ok" | "gone">(telegramId, "gone", (owner) =>
      this.targets.rejoinPart(owner.id, partId),
    );
  }

  switchChat(telegramId: bigint, target: "new" | "main"): Promise<void> {
    return this.asOwner(telegramId, undefined, (owner) =>
      this.targets.switchChat(owner.id, target),
    );
  }

  async snooze(
    telegramId: bigint,
    notificationId: string,
    preset: SnoozePreset,
  ): Promise<{ until: string } | null> {
    const owner = await this.ownerOf(telegramId);
    return owner && snoozeNotification(this.prisma, owner, notificationId, preset);
  }
}

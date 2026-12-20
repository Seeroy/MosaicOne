import {
  AgentErrors,
  HOME_FORMS,
  SHOW_VIEW,
  ToolViewSchema,
  unpinFromHome,
  viewCallOf,
} from "@mosaic/agent";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  InjectRedis,
  recordAudit,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { ActionSchema } from "@mosaic/renderer";
import type {
  ActionToken,
  HomePin,
  PinResult,
  PressResult,
  SendOutcome,
  ShownView,
} from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { z } from "zod";
import { ToolCallsService } from "../agent/tool-calls.service.ts";
import { CaptureErrors } from "../capture/capture.errors.ts";
import { pinShownView } from "../home/pin-shown.ts";
import type { OwnerSettings } from "../auth/owner-settings.ts";
import { pendingEvent } from "./chat-events.ts";
import { ownedEntry } from "./owned-entry.ts";

const ACTION_KEY = (token: string): string => `tg:act:${token}`;
const ACTION_TTL_SECONDS = 7 * 24 * 60 * 60;
const StoredActionSchema = z.object({
  userId: z.string(),
  sourceId: z.string(),
  action: ActionSchema,
});

/** views shown in the chat: their buttons, the widgets that repeat them and pinning to the main screen */
@Injectable()
export class ChatViews {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly toolCalls: ToolCallsService,
    private readonly modules: ModuleManager,
  ) {}

  async shown(userId: string, toolCallId: string): Promise<ShownView | null> {
    const row = await this.prisma.toolCall.findFirst({ where: { id: toolCallId, userId } });
    const view = ToolViewSchema.safeParse(row?.view);
    if (!view.success) return null;
    return {
      sourceId: toolCallId,
      node: view.data.node,
      widget: view.data.widget?.kind ?? null,
      pinnable: row?.name === SHOW_VIEW,
    };
  }

  async keepActions(
    userId: string,
    sourceId: string,
    actions: readonly ActionToken[],
  ): Promise<void> {
    if (actions.length === 0) return;
    const batch = this.redis.multi();
    for (const { token, action } of actions)
      batch.set(
        ACTION_KEY(token),
        JSON.stringify({ userId, sourceId, action }),
        "EX",
        ACTION_TTL_SECONDS,
      );
    await batch.exec();
  }

  async press(
    userId: string,
    token: string,
    ask: (text: string) => Promise<SendOutcome>,
  ): Promise<PressResult> {
    const gone: PressResult = { kind: "gone" };
    const raw = await this.redis.get(ACTION_KEY(token));
    const stored = ownedEntry(raw, StoredActionSchema, userId);
    if (!stored) return gone;
    const { action, sourceId } = stored;
    if ("ask" in action) return { kind: "ask", run: await ask(action.ask) };
    if ("navigate" in action) return { kind: "navigate", path: action.navigate };
    try {
      const { outcome, record } = await this.toolCalls.viewAction(sourceId, action, "telegram");
      if (outcome === "failed") return { kind: "failed", code: CaptureErrors.ACTION_FAILED };
      if (outcome === "pending") return { kind: "pending", card: pendingEvent(record) };
      const opened = "open" in action ? await this.shown(userId, record.id) : null;
      return {
        kind: "done",
        opened,
        refreshed: "open" in action ? null : await this.shown(userId, sourceId),
        undo: record.undoUntil ? { toolCallId: record.id, title: record.title } : null,
      };
    } catch (error: unknown) {
      if (!(error instanceof AppError)) throw error;
      if (error.code === AgentErrors.VIEW_UNAVAILABLE) return { kind: "failed", code: error.code };
      if (error.code === AgentErrors.VIEW_ACTION_STALE || error.code === CommonErrors.NOT_FOUND)
        return gone;
      throw error;
    }
  }

  async keepWidget(
    userId: string,
    widget: { sourceId: string; chatId: number; messageId: number },
  ): Promise<void> {
    await this.prisma.widgetInstance.create({
      data: {
        userId,
        toolCallId: widget.sourceId,
        chatId: BigInt(widget.chatId),
        messageId: widget.messageId,
      },
    });
  }

  async widgetsOf(
    userId: string,
    sourceId: string,
  ): Promise<Array<{ chatId: number; messageId: number }>> {
    const rows = await this.prisma.widgetInstance.findMany({
      where: { userId, toolCallId: sourceId },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    return rows.map((row) => ({ chatId: Number(row.chatId), messageId: row.messageId }));
  }

  /** the view whose button made the call */
  async behind(userId: string, toolCallId: string): Promise<ShownView | null> {
    const row = await this.prisma.toolCall.findFirst({
      where: { id: toolCallId, userId },
      select: { callId: true },
    });
    const pressed = row ? viewCallOf(row.callId) : null;
    return pressed ? this.shown(userId, pressed.sourceId) : null;
  }

  async pin(owner: OwnerSettings, sourceId: string): Promise<PinResult> {
    try {
      const pinned = await pinShownView(
        { prisma: this.prisma, modules: this.modules },
        { userId: owner.id, locale: owner.language },
        sourceId,
      );
      if (pinned.added.length === 0) return { kind: "already" };
      await this.auditHome(owner.id, "home.widget.pin", pinned.widget.title);
      return {
        kind: "pinned",
        pin: {
          widgetId: pinned.widget.id,
          created: pinned.created,
          wide: pinned.added.includes("wide"),
          phone: pinned.added.includes("phone"),
        },
      };
    } catch (error: unknown) {
      if (!(error instanceof AppError)) throw error;
      if (error.code === CommonErrors.NOT_FOUND) return { kind: "gone" };
      return { kind: "failed", code: error.code };
    }
  }

  async unpin(userId: string, pin: HomePin): Promise<void> {
    const added = HOME_FORMS.filter((form) => pin[form]);
    await unpinFromHome({ prisma: this.prisma, modules: this.modules }, userId, {
      widgetId: pin.widgetId,
      created: pin.created,
      added,
    });
    await this.auditHome(userId, "home.widget.unpin", pin.widgetId);
  }

  private auditHome(userId: string, action: string, resourceName: string): Promise<void> {
    return recordAudit(this.prisma, {
      userId,
      action,
      category: "settings",
      source: "telegram",
      actor: "owner",
      resourceType: "home_layout",
      resourceName,
      result: "success",
    });
  }
}

import { createHash } from "node:crypto";
import { type Database, InjectPrisma, InjectRedis, runAsSystem } from "@mosaic/core";
import { telegramWidgetsEnabled } from "@mosaic/instance";
import type { ShownView } from "@mosaic/telegram";
import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import type { Redis } from "ioredis";
import { ToolCallsService } from "../agent/tool-calls.service.ts";
import { asTelegramOwner } from "./as-owner.ts";
import { BotService } from "./bot.service.ts";
import { PeriodicPass } from "./periodic-pass.ts";
import { ChatViews } from "./chat-views.service.ts";

const EVERY_MS = 5_000;
/** the buttons of a message live this long, an older widget is left as it is */
const KEPT_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_VIEWS = 20;
const MARK_KEY = (userId: string): string => `tg:widgets:mark:${userId}`;
const DRAWN_KEY = (toolCallId: string): string => `tg:widgets:drawn:${toolCallId}`;

/** new rows of the audit log and the outbox are the signal that a widget may be stale */
@Injectable()
export class TelegramWidgetsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger("TelegramWidgets");
  private readonly passes = new PeriodicPass(
    () => this.pass(),
    (error) => this.logger.warn(`widgets not refreshed: ${String(error)}`),
  );

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly bot: BotService,
    private readonly views: ChatViews,
    private readonly toolCalls: ToolCallsService,
  ) {}

  onApplicationBootstrap(): void {
    this.passes.every(EVERY_MS);
  }

  onApplicationShutdown(): Promise<void> {
    return this.passes.stop();
  }

  refresh(): Promise<void> {
    return this.passes.run();
  }

  private async pass(): Promise<void> {
    if (!this.bot.mosaic) return;
    const sent = await runAsSystem(() =>
      this.prisma.widgetInstance.findMany({
        where: { createdAt: { gt: new Date(Date.now() - KEPT_MS) }, user: { blockedAt: null } },
        orderBy: { createdAt: "desc" },
        distinct: ["toolCallId"],
        take: MAX_VIEWS,
        select: { userId: true, toolCallId: true, user: { select: { telegramId: true } } },
      }),
    );
    const owners = new Map(sent.map((row) => [row.userId, row.user.telegramId]));
    for (const [userId, telegramId] of owners) {
      if (!(await telegramWidgetsEnabled(this.prisma, userId))) continue;
      const mark = await this.markOf(userId);
      if ((await this.redis.get(MARK_KEY(userId))) === mark) continue;
      for (const row of sent.filter((item) => item.userId === userId))
        await this.redraw(telegramId, row.toolCallId);
      // taken before the views were read: a write during the pass is seen by the next one
      await this.redis.set(MARK_KEY(userId), mark, "PX", KEPT_MS);
    }
  }

  private async markOf(userId: string): Promise<string> {
    const [audit, event] = await runAsSystem(() =>
      Promise.all([
        this.prisma.auditLog.findFirst({
          where: { userId },
          orderBy: { createdAt: "desc" },
          select: { id: true },
        }),
        this.prisma.outboxEvent.findFirst({
          where: { userId },
          orderBy: { id: "desc" },
          select: { id: true },
        }),
      ]),
    );
    return `${audit?.id ?? ""}:${event?.id ?? ""}`;
  }

  /** Loads the view again and pushes it only when it differs from what was pushed last */
  private async redraw(telegramId: bigint, toolCallId: string): Promise<void> {
    try {
      const view = await asTelegramOwner<ShownView | null>(
        this.prisma,
        telegramId,
        null,
        async (owner) => {
          await this.toolCalls.view(toolCallId);
          return this.views.shown(owner.id, toolCallId);
        },
      );
      if (!view) return;
      const drawn = createHash("sha256").update(JSON.stringify(view.node)).digest("base64url");
      if ((await this.redis.get(DRAWN_KEY(toolCallId))) === drawn) return;
      await this.bot.mosaic?.redraw(telegramId, view);
      await this.redis.set(DRAWN_KEY(toolCallId), drawn, "PX", KEPT_MS);
    } catch (error: unknown) {
      // one view that cannot be drawn must not hold the others back
      this.logger.warn(`widget of call ${toolCallId} not refreshed: ${String(error)}`);
    }
  }
}

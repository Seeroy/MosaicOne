import { type Database, InjectPrisma } from "@mosaic/core";
import { noteBotReach } from "@mosaic/instance";
import { ASK_REF } from "@mosaic/agent/asks";
import { BACKGROUND_SOURCE, JOB_SOURCE } from "@mosaic/jobs";
import { claimUndelivered, markDelivered, type PendingNotification } from "@mosaic/scheduler";
import { hasMarkdownBody, type InteractiveDelivery, isBotBlocked } from "@mosaic/telegram";
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { z } from "zod";
import { TelegramAsks } from "./asks.service.ts";
import { TELEGRAM_OPTIONS, type TelegramOptions } from "./bot-options.ts";
import { BotService } from "./bot.service.ts";
import { PeriodicPass } from "./periodic-pass.ts";
import { TelegramChatService } from "./chat.service.ts";
import { TelegramDraftsService } from "./drafts.service.ts";

const RefSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("draft"), id: z.uuid() }),
  z.object({ type: z.literal("job-result"), jobRunId: z.uuid() }),
  z.object({ type: z.literal("task-cards"), taskId: z.uuid() }),
  z.object({ type: z.literal("run-cards"), runId: z.uuid() }),
  z.object({ type: z.literal(ASK_REF), id: z.uuid() }),
  z.object({ type: z.literal("artifact"), artifactId: z.uuid() }),
]);

const plain = (item: PendingNotification): Extract<InteractiveDelivery, { kind: "result" }> => ({
  kind: "result",
  message: {
    title: item.title,
    body: item.body,
    ...(hasMarkdownBody(item.ref) && { markdown: true }),
    ...(!item.critical && { notificationId: item.id }),
  },
  views: [],
  cards: [],
});

/** only messages with buttons: their tokens live with the bot, plain text goes from the worker (ADR-0031) */
@Injectable()
export class TelegramDeliveryService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger("TelegramDelivery");
  private readonly passes = new PeriodicPass(
    (now) => this.pass(now),
    (error) => this.logger.error(`delivery failed: ${String(error)}`),
  );

  constructor(
    @Inject(TELEGRAM_OPTIONS) private readonly options: TelegramOptions,
    @InjectPrisma() private readonly prisma: Database,
    private readonly bot: BotService,
    private readonly drafts: TelegramDraftsService,
    private readonly chat: TelegramChatService,
    private readonly asks: TelegramAsks,
  ) {}

  onApplicationBootstrap(): void {
    this.passes.every(this.options.sweepMs);
  }

  onApplicationShutdown(): Promise<void> {
    return this.passes.stop();
  }

  deliver(now?: Date): Promise<void> {
    return this.passes.run(now);
  }

  /** Answers a process before this one was telling or waiting for are picked up and told */
  private async resume(now: Date): Promise<void> {
    for (const { telegramId, run } of await this.chat.owedRuns(now))
      await this.bot.mosaic?.resume(telegramId, run);
  }

  private async pass(now: Date): Promise<void> {
    // without a bot nothing is claimed, so no attempt is spent while it is off
    if (!this.bot.mosaic) return;
    await this.resume(now);
    for (const item of await claimUndelivered(this.prisma, now, { kind: "interactive" })) {
      const mosaic = this.bot.mosaic;
      if (!mosaic) return;
      try {
        const delivery = await this.prepare(item);
        const messageId = delivery ? await mosaic.deliver(item.telegramId, delivery) : null;
        // the id of the sent message is what a reply to this notification is matched by
        await markDelivered(this.prisma, item.id, new Date(), {
          ...(messageId !== null && { messageId }),
        });
        if (messageId !== null) await noteBotReach(this.prisma, item.userId, false);
      } catch (error: unknown) {
        if (isBotBlocked(error)) await noteBotReach(this.prisma, item.userId, true);
        this.logger.warn(
          `telegram send failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }

  /** Null when there is nothing left to tell, such as a draft already decided on the web */
  private async prepare(item: PendingNotification): Promise<InteractiveDelivery | null> {
    const ref = RefSchema.safeParse(item.ref);
    if (!ref.success) return plain(item);
    // a ref is written by whoever made the notification: it counts only for what that maker owns
    switch (ref.data.type) {
      case "draft": {
        const slug = item.source.startsWith("mod:") ? item.source.slice(4) : null;
        if (slug === null) return plain(item);
        // whatever the module proposed by now goes along, so what comes after the first is never left out
        const cards = await this.drafts.unshown(item.telegramId, slug);
        return cards.length === 0 ? null : { kind: "drafts", cards };
      }
      case "job-result":
        return item.source === JOB_SOURCE ? this.jobResult(item, ref.data.jobRunId) : plain(item);
      case "task-cards":
        return item.source === BACKGROUND_SOURCE
          ? { ...plain(item), cards: await this.chat.taskCards(item.telegramId, ref.data.taskId) }
          : plain(item);
      case "run-cards": {
        if (item.source !== "core") return plain(item);
        // decided on the web before it was sent: nothing left to ask
        const cards = await this.chat.runCards(item.telegramId, ref.data.runId);
        return cards.length === 0 ? null : { ...plain(item), cards };
      }
      case "ask": {
        if (item.source !== "core") return plain(item);
        // answered on the web before it was sent: nothing left to ask
        const ask = await this.asks.message(item.telegramId, ref.data.id, item.actions);
        return ask ? { kind: "ask", ask } : null;
      }
      case "artifact":
        return item.source === "core"
          ? { kind: "artifact", artifactId: ref.data.artifactId, caption: item.title }
          : plain(item);
      default:
        return ref.data satisfies never;
    }
  }

  private async jobResult(
    item: PendingNotification,
    jobRunId: string,
  ): Promise<InteractiveDelivery> {
    const result = await this.chat.jobResult(item.telegramId, jobRunId);
    const fallback = plain(item);
    if (!result) return fallback;
    const { views, cards, artifactIds } = result;
    if (views.length + cards.length + artifactIds.length === 0) return fallback;
    return {
      ...fallback,
      // with a digest drawn below, its plain lines in the text would say everything twice
      ...(result.views.length > 0 && {
        // the message in the chat opens with the title the notification already has
        message: {
          ...fallback.message,
          body: result.reply.replace(`**${item.title}**`, "").trim(),
        },
      }),
      views,
      cards,
      artifactIds,
    };
  }
}

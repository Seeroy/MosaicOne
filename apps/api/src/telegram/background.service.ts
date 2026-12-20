import { type Database, InjectPrisma, runAsSystem } from "@mosaic/core";
import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { asTelegramOwner } from "./as-owner.ts";
import { backgroundCard } from "./background-card.ts";
import { TELEGRAM_OPTIONS, type TelegramOptions } from "./bot-options.ts";
import { BotService } from "./bot.service.ts";
import { PeriodicPass } from "./periodic-pass.ts";

// a task that ended a while ago has had its last edit
const FINISHED_WATCHED_MS = 10 * 60 * 1000;

/** one message per task: sent when first seen, edited on change */
@Injectable()
export class TelegramBackgroundService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger("TelegramBackground");
  private readonly passes = new PeriodicPass(
    (now) => this.pass(now),
    (error) => this.logger.error(`refresh failed: ${String(error)}`),
  );

  constructor(
    @Inject(TELEGRAM_OPTIONS) private readonly options: TelegramOptions,
    @InjectPrisma() private readonly prisma: Database,
    private readonly bot: BotService,
  ) {}

  onApplicationBootstrap(): void {
    this.passes.every(this.options.sweepMs);
  }

  onApplicationShutdown(): Promise<void> {
    return this.passes.stop();
  }

  refresh(now?: Date): Promise<void> {
    return this.passes.run(now);
  }

  private async pass(now: Date): Promise<void> {
    if (!this.bot.mosaic) return;
    const tasks = await runAsSystem(() =>
      this.prisma.backgroundTask.findMany({
        where: {
          user: { blockedAt: null },
          OR: [
            { status: { in: ["active", "paused"] } },
            {
              telegramMessageId: { not: null },
              finishedAt: { gt: new Date(now.getTime() - FINISHED_WATCHED_MS) },
            },
          ],
        },
        include: { user: { select: { telegramId: true } } },
      }),
    );
    for (const task of tasks) {
      const mosaic = this.bot.mosaic;
      if (!mosaic) return;
      const { telegramId } = task.user;
      try {
        await asTelegramOwner(this.prisma, telegramId, undefined, async (owner) => {
          const card = await backgroundCard(this.prisma, task, owner.language);
          const shown = JSON.stringify([card.title, card.body, card.buttons]);
          if (shown === task.telegramShown) return;
          const messageId = await mosaic.showBackground(telegramId, card, task.telegramMessageId);
          await this.prisma.backgroundTask.updateMany({
            where: { id: task.id },
            data: { telegramMessageId: messageId, telegramShown: shown },
          });
        });
      } catch (error: unknown) {
        this.logger.warn(
          `telegram send failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }
}

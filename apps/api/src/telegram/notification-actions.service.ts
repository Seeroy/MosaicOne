import { type Database, InjectPrisma, isProblem } from "@mosaic/core";
import { markDelivered } from "@mosaic/scheduler";
import type { NotificationActionOutcome, NotificationActionPort } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import { ModuleDraftsService } from "../drafts/drafts.service.ts";
import { NotificationActionsService } from "../notifications/actions.service.ts";
import { asTelegramOwner } from "./as-owner.ts";
import { TelegramDraftsService } from "./drafts.service.ts";
import { failedOutcome } from "./failed-outcome.ts";

@Injectable()
export class TelegramNotificationActions implements NotificationActionPort {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly actions: NotificationActionsService,
    private readonly drafts: ModuleDraftsService,
    private readonly cards: TelegramDraftsService,
  ) {}

  run(
    telegramId: bigint,
    notificationId: string,
    index: number,
  ): Promise<NotificationActionOutcome> {
    const gone: NotificationActionOutcome = { outcome: "gone" };
    return asTelegramOwner<NotificationActionOutcome>(this.prisma, telegramId, gone, async () => {
      try {
        const pressed = await this.actions.press(notificationId, index);
        switch (pressed.outcome) {
          case "confirm": {
            const card = await this.cards.card(telegramId, pressed.draft.id);
            return card ? { outcome: "confirm", card } : gone;
          }
          case "rewritten":
            return { ...pressed, version: pressed.version.toISOString() };
          case "done":
            return { outcome: "done", ...(pressed.draft && { undoId: pressed.draft.id }) };
          default:
            return pressed satisfies never;
        }
      } catch (error: unknown) {
        if (!isProblem(error)) throw error;
        return error.code === "NOT_FOUND" ? gone : failedOutcome(error);
      }
    });
  }

  undo(telegramId: bigint, actionId: string): Promise<boolean> {
    return asTelegramOwner(this.prisma, telegramId, false, async () => {
      try {
        await this.drafts.undo(actionId);
        return true;
      } catch (error: unknown) {
        if (isProblem(error)) return false;
        throw error;
      }
    });
  }

  delivered(
    telegramId: bigint,
    notificationId: string,
    version: string,
    messageId: number,
  ): Promise<void> {
    return asTelegramOwner(this.prisma, telegramId, undefined, async () => {
      const own = await this.prisma.notification.findFirst({ where: { id: notificationId } });
      if (own)
        await markDelivered(this.prisma, own.id, new Date(), {
          version: new Date(version),
          messageId,
        });
    });
  }
}

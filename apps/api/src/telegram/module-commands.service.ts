import { type Database, InjectPrisma, isProblem } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import type { ModuleCommandGroup, ModuleCommandOutcome, ModuleCommandPort } from "@mosaic/telegram";
import { Injectable, Logger } from "@nestjs/common";
import { ModuleCommandsService } from "../drafts/module-commands.service.ts";
import { asTelegramOwner } from "./as-owner.ts";
import { failedOutcome } from "./failed-outcome.ts";
import { TelegramDraftsService } from "./drafts.service.ts";

/** The bot side of the commands of modules, the web runs the same ones */
@Injectable()
export class TelegramModuleCommands implements ModuleCommandPort {
  private readonly logger = new Logger(TelegramModuleCommands.name);

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly commands: ModuleCommandsService,
    private readonly cards: TelegramDraftsService,
  ) {}

  menu(): Array<{ command: string; description: { ru: string; en: string } }> {
    return this.modules
      .contributions()
      .flatMap((module) =>
        module.commands.map(({ command, description }) => ({ command, description })),
      );
  }

  helpFor(telegramId: bigint): Promise<readonly ModuleCommandGroup[]> {
    return asTelegramOwner<readonly ModuleCommandGroup[]>(this.prisma, telegramId, [], () =>
      Promise.resolve(
        this.modules.contributions().map(({ name, commands }) => ({
          name,
          commands: commands.map(({ command, description }) => ({ command, description })),
        })),
      ),
    );
  }

  run(telegramId: bigint, command: string, args: string): Promise<ModuleCommandOutcome | null> {
    return asTelegramOwner<ModuleCommandOutcome | null>(this.prisma, telegramId, null, async () => {
      try {
        const done = await this.commands.run(command, args.slice(0, 2000));
        switch (done.outcome) {
          case "unknown":
            return null;
          case "reply":
            return { outcome: "reply", text: done.text };
          case "done":
            return { outcome: "done", ...(done.draft && { undoId: done.draft.id }) };
          case "confirm": {
            const card = await this.cards.card(telegramId, done.draft.id);
            return card ? { outcome: "confirm", card } : { outcome: "failed", code: "NOT_FOUND" };
          }
          default:
            return done satisfies never;
        }
      } catch (error: unknown) {
        if (isProblem(error)) return failedOutcome(error);
        this.logger.warn(`command /${command} failed: ${String(error)}`);
        return { outcome: "failed", code: "MODULE_ACTION_FAILED" };
      }
    });
  }
}

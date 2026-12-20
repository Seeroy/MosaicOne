import { MemoryFolder } from "@mosaic/artifacts";
import { type Database, InjectPrisma, runAsSystem, runAsUser } from "@mosaic/core";
import type { MemoryOverview, MemoryPort } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";

const RECENT_CHANGES = 5;

/** What /memory shows: the files and their latest changes, read as the Memory screen reads them */
@Injectable()
export class TelegramMemoryService implements MemoryPort {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  async overview(telegramId: bigint): Promise<MemoryOverview | null> {
    // the only identity is the Telegram id of the verified sender
    const user = await runAsSystem(() =>
      this.prisma.user.findFirst({
        where: { telegramId, blockedAt: null },
        select: { id: true, timezone: true },
      }),
    );
    if (!user) return null;
    return runAsUser(user.id, { type: "user", id: user.id }, async () => {
      const memory = new MemoryFolder(this.prisma);
      const files = await memory.list();
      const changes = await memory.recentChanges(RECENT_CHANGES);
      return { timeZone: user.timezone, files, changes };
    });
  }
}

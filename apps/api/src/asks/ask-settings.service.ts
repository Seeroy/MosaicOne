import {
  type AskSettings,
  EVENING_JOB,
  EVENING_KEY,
  readAskSettings,
  writeAskSettings,
} from "@mosaic/agent/asks";
import { type Database, InjectPrisma, RequestContext } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { cancel, nextLocalTime, schedule } from "@mosaic/scheduler";
import { Injectable } from "@nestjs/common";
import type { z } from "zod";
import { type AskRow, AskViewsService, type Reader } from "./ask-views.service.ts";
import type { AskSettingsSchema } from "./asks.schemas.ts";

const MAX_MUTED = 500;

/** what the owner lets the agent ask about, and the evening talk in the schedule */
@Injectable()
export class AskSettingsService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly views: AskViewsService,
  ) {}

  async settings(): Promise<z.output<typeof AskSettingsSchema>> {
    const userId = RequestContext.userId();
    const settings = await this.current(userId);
    const muted =
      settings.mutedKeys.length === 0
        ? []
        : await this.prisma.agentAsk.findMany({
            where: { key: { in: settings.mutedKeys } },
            orderBy: { createdAt: "desc" },
            distinct: ["key"],
            select: { key: true, title: true },
          });
    return {
      ...settings,
      modules: this.modules.contributions().flatMap(({ slug, asks }) => {
        const found = this.views.module(slug);
        const asking = asks.intakes.length + asks.followUps.length + asks.missing.length > 0;
        return found && asking ? [found] : [];
      }),
      muted: settings.mutedKeys.map((key) => ({
        key,
        title: muted.find((row) => row.key === key)?.title ?? key,
      })),
    };
  }

  async saveSettings(settings: AskSettings): Promise<z.output<typeof AskSettingsSchema>> {
    const reader = await this.views.reader();
    const before = await this.current(reader.userId);
    await writeAskSettings(this.prisma, reader.userId, settings);
    if (before.evening !== settings.evening || before.eveningTime !== settings.eveningTime)
      await this.scheduleTalk(reader, settings);
    return this.settings();
  }

  /** "Automations" may have paused or moved the talk */
  private async current(userId: string): Promise<AskSettings> {
    const settings = await readAskSettings(this.prisma, userId);
    const row = await this.prisma.scheduledFire.findFirst({
      where: { source: "core", key: EVENING_JOB },
      select: { localStart: true, pausedAt: true },
    });
    if (!row) return settings;
    return {
      ...settings,
      evening: settings.evening && row.pausedAt === null,
      eveningTime: row.localStart?.slice(11, 16) ?? settings.eveningTime,
    };
  }

  private async scheduleTalk(reader: Reader, settings: AskSettings): Promise<void> {
    const row = { userId: reader.userId, source: "core", key: EVENING_JOB };
    // made anew, so a row the owner paused in "Automations" comes back when they switch the talk on here
    await cancel(this.prisma, row);
    if (!settings.evening) return;
    await schedule(this.prisma, {
      ...row,
      at: nextLocalTime(settings.eveningTime, reader.timeZone),
      timeZone: reader.timeZone,
      rrule: "FREQ=DAILY",
      title: reader.language === "en" ? "Evening talk" : "Вечерний разговор",
    });
  }

  /** "never offer again"; the question itself is closed by the caller */
  async mute(row: AskRow): Promise<void> {
    const settings = await readAskSettings(this.prisma, row.userId);
    const next: AskSettings =
      row.key === EVENING_KEY
        ? { ...settings, evening: false }
        : row.kind === "hint"
          ? { ...settings, hints: false }
          : {
              ...settings,
              mutedKeys: [...new Set([...settings.mutedKeys, row.key])].slice(-MAX_MUTED),
            };
    await writeAskSettings(this.prisma, row.userId, next);
    if (row.key === EVENING_KEY) await this.scheduleTalk(await this.views.reader(), next);
  }
}

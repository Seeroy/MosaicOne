import { agendaRange, getSettings, loadAgenda, type Owner, parsePeriod } from "@mosaic/calendar";
import { type Database, InjectPrisma, loadModuleScope, runAsSystem, runAsUser } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { utcToLocal } from "@mosaic/scheduler";
import type { Agenda, AgendaRequest, CalendarPort } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";

const isDate = (value: string): boolean => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
};

/** What /cal shows: the owner's events and layers, hidden ones left out, as the web calendar would */
@Injectable()
export class TelegramCalendarService implements CalendarPort {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
  ) {}

  async agenda(
    telegramId: bigint,
    request: AgendaRequest,
  ): Promise<Agenda | "unknownPhrase" | null> {
    // the only identity is the Telegram id of the verified sender
    const user = await runAsSystem(() =>
      this.prisma.user.findFirst({
        where: { telegramId, blockedAt: null },
        select: { id: true, language: true, timezone: true },
      }),
    );
    if (!user) return null;
    const owner: Owner = { userId: user.id, language: user.language, timeZone: user.timezone };
    return runAsUser(user.id, { type: "user", id: user.id }, async () => {
      await loadModuleScope(this.prisma);
      return this.build(owner, request);
    });
  }

  private async build(owner: Owner, request: AgendaRequest): Promise<Agenda | "unknownPhrase"> {
    const today = utcToLocal(new Date(), owner.timeZone).slice(0, 10);
    const asked =
      request.kind === "phrase"
        ? parsePeriod(request.text, today)
        : {
            view: request.period,
            date: request.date !== null && isDate(request.date) ? request.date : today,
          };
    if (!asked) return "unknownPhrase";
    const settings = await getSettings(this.prisma);
    const range = agendaRange(asked.view, asked.date, settings.weekStart);
    return {
      period: asked.view,
      ...range,
      ...(await loadAgenda(this.prisma, this.modules, owner, range)),
    };
  }
}

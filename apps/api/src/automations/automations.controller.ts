import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  diffChanges,
  Endpoint,
  InjectPrisma,
  recordAudit,
  RequestContext,
} from "@mosaic/core";
import { journalAutomation } from "@mosaic/agent";
import { ModuleManager } from "@mosaic/module-runtime";
import {
  isWeekdaysRule,
  moduleOfSource,
  nextLocalTime,
  nextRun,
  zonedToUtc,
} from "@mosaic/scheduler";
import { Body, Controller, Get, HttpStatus, Logger, Param, Patch, Post } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import type { ScheduledFire } from "@mosaic/db";

const AutomationViewSchema = z
  .object({
    id: z.uuid(),
    /** "core" or "mod:<slug>": who made the schedule */
    source: z.string(),
    key: z.string(),
    title: z.string(),
    /** the recurrence rule, null for a one-off */
    rrule: z.string().nullable(),
    /** the wall-clock time of a daily job, `HH:mm`; null when the rule is not a plain daily one */
    time: z.string().nullable(),
    timeZone: z.string(),
    paused: z.boolean(),
    /** a Monday to Friday schedule leaves out the Russian public holidays; null where the choice does not apply */
    skipHolidays: z.boolean().nullable(),
    nextFireAt: z.date().nullable(),
    lastFiredAt: z.date().nullable(),
    /** only the daily jobs of the core have a time the owner can change */
    editable: z.boolean(),
    /** the automation of a module: it can be started by hand, see `POST /automations/module/:slug/:key/run` */
    runnable: z.boolean(),
  })
  .meta({ id: "Automation" });

const AutomationListSchema = z
  .object({ automations: z.array(AutomationViewSchema) })
  .meta({ id: "AutomationList" });

const AutomationPatchSchema = z
  .object({
    paused: z.boolean().optional(),
    skipHolidays: z.boolean().optional(),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Nothing to change",
  })
  .meta({ id: "AutomationPatch" });

const RunParamsSchema = z.object({
  slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/),
  key: z.string().regex(/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/),
});

const AutomationRunSchema = z
  .object({ status: z.literal("started"), module: z.string(), key: z.string() })
  .meta({ id: "AutomationRun" });

type View = z.output<typeof AutomationViewSchema>;

/** The time of a daily job is the owner's to move, whether the core or a module runs it */
const movable = (row: ScheduledFire): boolean =>
  row.rrule === "FREQ=DAILY" && (row.source === "core" || row.source.startsWith("automation:"));

/** Holidays are a choice for what the core and the automations of modules run on weekdays */
const skippable = (row: ScheduledFire): boolean =>
  (row.source === "core" || row.source.startsWith("automation:")) &&
  row.rrule !== null &&
  isWeekdaysRule(row.rrule);

const toView = (row: ScheduledFire): View => ({
  id: row.id,
  source: row.source,
  key: row.key,
  title: row.title,
  rrule: row.rrule,
  time: row.rrule === "FREQ=DAILY" ? (row.localStart?.slice(11) ?? null) : null,
  timeZone: row.timeZone,
  paused: row.pausedAt !== null,
  skipHolidays: skippable(row) ? row.skipHolidays : null,
  nextFireAt: row.doneAt === null ? row.fireAt : null,
  lastFiredAt: row.lastFiredAt,
  editable: movable(row),
  runnable: row.source.startsWith("automation:"),
});

/** one-off reminders are not listed, they belong to the screens of their modules */
@TokenSection("jobs")
@Controller("automations")
export class AutomationsController {
  private readonly logger = new Logger(AutomationsController.name);

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
  ) {}

  @Get()
  @Endpoint({
    operationId: "listAutomations",
    summary: "Jobs and repeating schedules that run on their own",
    response: AutomationListSchema,
  })
  async list(): Promise<z.output<typeof AutomationListSchema>> {
    const rows = await this.prisma.scheduledFire.findMany({
      // jobs of the agent have their own screen, with a journal
      where: {
        source: { notIn: ["job", "calendar"] },
        OR: [{ source: "core" }, { rrule: { not: null } }],
      },
      orderBy: [{ source: "asc" }, { createdAt: "asc" }],
    });
    const shown = rows.filter((row) => {
      const slug = moduleOfSource(row.source);
      return slug === null || RequestContext.seesModule(slug);
    });
    return { automations: shown.map(toView) };
  }

  @Patch(":id")
  @Audit({ action: "automation.update", category: "automation", resourceType: "automation" })
  @Endpoint({
    operationId: "updateAutomation",
    summary: "Pause or resume an automation, move the time of a daily job or skip public holidays",
    response: AutomationViewSchema,
  })
  async update(
    @Param("id", { schema: idParam }) automationId: string,
    @Body({ schema: AutomationPatchSchema }) patch: z.output<typeof AutomationPatchSchema>,
  ): Promise<View> {
    const row = await this.prisma.scheduledFire.findUnique({ where: { id: automationId } });
    if (!row) throw new AppError(CommonErrors.NOT_FOUND);
    const owner = moduleOfSource(row.source);
    if (owner !== null) await this.modules.admitted(RequestContext.userId(), owner);
    if (patch.skipHolidays !== undefined && !skippable(row))
      throw new AppError(CommonErrors.VALIDATION_FAILED);
    const now = new Date();
    let { fireAt, localStart } = row;
    const skipHolidays = patch.skipHolidays ?? row.skipHolidays;
    const resumed = patch.paused === false && row.pausedAt !== null;
    const rechosen = skipHolidays !== row.skipHolidays && row.doneAt === null;
    if (patch.time !== undefined) {
      if (!movable(row)) throw new AppError(CommonErrors.VALIDATION_FAILED);
      localStart = nextLocalTime(patch.time, row.timeZone, now);
      fireAt = zonedToUtc(localStart, row.timeZone);
    } else if ((resumed || rechosen) && row.rrule && row.localStart) {
      // a resumed repeat does not fire for the days it was off, and a new choice moves the next day at once
      const repeat = {
        rrule: row.rrule,
        localStart: row.localStart,
        timeZone: row.timeZone,
        exdates: row.exdates,
        skipHolidays,
      };
      fireAt = nextRun(repeat, now) ?? fireAt;
    }
    const updated = await this.prisma.scheduledFire.update({
      where: { id: automationId },
      data: {
        fireAt,
        localStart,
        skipHolidays,
        ...(patch.paused !== undefined && { pausedAt: patch.paused ? now : null }),
        ...(patch.time !== undefined && { claimedAt: null }),
      },
    });
    RequestContext.auditNote({
      resourceName: updated.title,
      changes: diffChanges(
        {
          paused: row.pausedAt !== null,
          time: row.localStart?.slice(11) ?? null,
          skipHolidays: row.skipHolidays,
        },
        {
          paused: updated.pausedAt !== null,
          time: updated.localStart?.slice(11) ?? null,
          skipHolidays: updated.skipHolidays,
        },
      ),
    });
    return toView(updated);
  }

  @TokenSection("modules")
  @Post("module/:slug/:key/run")
  @Audit({ action: "automation.run", category: "automation", resourceType: "automation" })
  @Endpoint({
    operationId: "runModuleAutomation",
    summary: "Start an automation of a module now, whatever its schedule says",
    status: HttpStatus.ACCEPTED,
    response: AutomationRunSchema,
    errors: [CommonErrors.NOT_FOUND],
  })
  async run(
    @Param("slug", { schema: RunParamsSchema.shape.slug }) slug: string,
    @Param("key", { schema: RunParamsSchema.shape.key }) key: string,
  ): Promise<z.output<typeof AutomationRunSchema>> {
    await this.modules.admitted(RequestContext.userId(), slug);
    const known = this.modules.contribution(slug)?.automations.some((item) => item.key === key);
    if (!known) throw new AppError(CommonErrors.NOT_FOUND);
    const userId = RequestContext.userId();
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { language: true, timezone: true },
    });
    RequestContext.auditNote({
      resourceName: key,
      moduleId: this.modules.contribution(slug)?.id ?? slug,
    });
    // not awaited, a run that calls a model takes minutes (rule 6)
    void this.start(slug, key, userId, user).catch((error: unknown) =>
      this.logger.error(`automation ${slug}.${key} could not be journalled: ${String(error)}`),
    );
    return { status: "started", module: slug, key };
  }

  private async start(
    slug: string,
    key: string,
    userId: string,
    user: { language: string; timezone: string },
  ): Promise<void> {
    const contribution = this.modules.contribution(slug);
    const info = contribution?.automations.find((item) => item.key === key);
    const outcome = await journalAutomation(
      this.prisma,
      {
        userId,
        source: `mod:${slug}`,
        key,
        title: (user.language === "en" ? info?.title.en : info?.title.ru) ?? key,
        trigger: "manual",
        usesAi: info?.usesAi ?? false,
        timeZone: user.timezone,
      },
      () =>
        this.modules.runAutomation(slug, key, {
          userId,
          locale: user.language,
          timeZone: user.timezone,
          trigger: "manual",
        }),
    );
    if (outcome.status !== "failed") return;
    this.logger.warn(`automation ${slug}.${key} failed: ${outcome.error}`);
    await recordAudit(this.prisma, {
      userId,
      action: "automation.run",
      category: "automation",
      source: "module",
      actor: "module",
      moduleId: contribution?.id,
      resourceType: "automation",
      resourceName: key,
      result: "failed",
      error: outcome.error,
    });
  }
}

import { toLocale } from "@mosaic/i18n";
import {
  auditRetention,
  type Database,
  InjectPrisma,
  InjectRedis,
  purgeAudit,
  purgeLogs,
  purgeSessions,
  rememberDefaultRetention,
  runAsUser,
} from "@mosaic/core";
import { checkBudgets } from "@mosaic/agent";
import { EVENING_JOB } from "@mosaic/agent/asks";
import { expireStale } from "@mosaic/agent/stale";
import { noteBotReach } from "@mosaic/instance";
import { ModuleManager, measureModuleData } from "@mosaic/module-runtime";
import { jobFireHandler } from "@mosaic/jobs";
import {
  claimUndelivered,
  ensureDailyJob,
  type JobContext,
  markDelivered,
  tick,
} from "@mosaic/scheduler";
import { PushFallback, type PushOptions } from "./push.ts";
import { isBotBlocked, hasMarkdownBody } from "@mosaic/telegram";
import { TelegramOutbox, type TelegramOutboxOptions } from "./telegram-outbox.ts";
import { collectDue, type DueAutomation, runDue, syncAutomations } from "./automations.ts";
import { ensureMemoryTidyJob, MEMORY_TIDY_JOB, runMemoryTidy } from "./memory-tidy.ts";
import { composeEvening, talkIsOn } from "./talk.ts";
import {
  addBriefLine,
  BRIEFS,
  briefRun,
  type BriefRun,
  composeBrief,
  holdForLine,
  journalBriefs,
  type PendingLine,
} from "./brief.ts";
import type { BriefLineDeps } from "@mosaic/agent/brief-line";
import {
  type DynamicModule,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import type { Redis } from "ioredis";
import { type ModelAccess, modelCalls } from "./model-calls.ts";

const OPTIONS = Symbol("SCHEDULER_OPTIONS");

export interface SchedulerOptions {
  /** how often due rows are looked for; the spec asks for 15 seconds */
  tickMs: number;
  /** the connection of the environment; what the owner sets in the interface wins (ADR-0028) */
  telegram: TelegramOutboxOptions;
  push: PushOptions;
  /** what the line of the `fast` role over a brief needs */
  ai: ModelAccess;
  /** how the rows modules keep of each account are measured for its storage quota */
  moduleData: { databaseUrl: string; secret: string };
  /** audit entries older than this are deleted by an hourly sweep */
  auditRetentionDays: number;
}

// app_log is for finding a recent error without the server, so it is short-lived (spec 11.4)
const LOG_RETENTION_DAYS = 30;
const SWEEP_EVERY_MS = 60 * 60 * 1000;

interface Fired {
  due: DueAutomation[];
  briefs: BriefRun[];
  lines: PendingLine[];
  tidies: JobContext[];
  failed: Set<string>;
}

/** all state is in Postgres: what came due while the worker was down fires on the first tick (docs/spec.md 9.1) */
@Injectable()
class SchedulerWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Scheduler");
  private timer: ReturnType<typeof setInterval> | undefined;
  private running = false;
  private stopped = false;
  private lastSweep = 0;
  private measuring = false;

  private readonly telegram: TelegramOutbox;
  private readonly push: PushFallback;
  private readonly briefAi: BriefLineDeps;

  constructor(
    @Inject(OPTIONS) private readonly options: SchedulerOptions,
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    @InjectRedis() redis: Redis,
  ) {
    this.briefAi = {
      prisma,
      ...modelCalls(options.ai, redis),
    };
    this.telegram = new TelegramOutbox(prisma, options.telegram);
    this.push = new PushFallback(prisma, options.push, (message) => this.logger.warn(message));
  }

  onModuleInit(): void {
    this.timer = setInterval(() => void this.cycle(), this.options.tickMs);
    void this.cycle();
  }

  /** One pass; a slow one is not overlapped by the next */
  private async cycle(): Promise<void> {
    if (this.running || this.stopped) return;
    this.running = true;
    try {
      await this.prepare();
      const found: Fired = { due: [], briefs: [], lines: [], tidies: [], failed: new Set() };
      const made = await this.fire(found);
      await this.follow(found);
      if (made > 0) this.logger.log(`fired ${made} notification(s)`);
      const warned = await checkBudgets(this.prisma);
      if (warned > 0) this.logger.log(`${warned} budget warning(s)`);
      await this.deliver();
      await this.sweep();
    } catch (error: unknown) {
      this.logger.error(`cycle failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.running = false;
    }
  }

  /** the tick itself: what it fires is collected into `found` for the work that follows it */
  private fire(found: Fired): Promise<number> {
    const talk = async (context: JobContext) => {
      const { result, brief } = await composeEvening(this.prisma, this.modules, context);
      const evening = BRIEFS.find((item) => item.edition === "evening");
      if (!evening || !brief.included) return result;
      found.briefs.push(briefRun(evening, context, brief.result));
      // the line is about the brief, so a message without one gets none
      return brief.result === null
        ? result
        : holdForLine(this.briefAi, evening, context, result, found.lines);
    };
    return tick(
      this.prisma,
      new Date(),
      {
        [EVENING_JOB]: talk,
        // the proposals bring their own notification, if there are any
        [MEMORY_TIDY_JOB.key]: async (context: JobContext) => {
          found.tidies.push(context);
          return null;
        },
        ...Object.fromEntries(
          BRIEFS.map((brief) => [
            brief.key,
            async (context: JobContext) => {
              // the evening talk carries the brief at its own time: never two messages (spec 9.5)
              if (brief.edition === "evening" && (await talkIsOn(this.prisma, context.userId)))
                return null;
              const result = await composeBrief(this.prisma, this.modules, brief, context);
              found.briefs.push(briefRun(brief, context, result));
              return holdForLine(this.briefAi, brief, context, result, found.lines);
            },
          ]),
        ),
      },
      // agent jobs only queue a run here; module automations are noted and run after the tick
      { job: jobFireHandler, ...collectDue(this.modules, found.due) },
      (userId, error) => {
        found.failed.add(userId);
        this.logger.error(`the schedule of ${userId} did not fire: ${String(error)}`);
      },
    );
  }

  /** the rows of an account whose transaction was rolled back come due again, nothing runs ahead of it */
  private async follow({ due, briefs, lines, tidies, failed }: Fired): Promise<void> {
    const fired = <Item extends { userId: string }>(items: readonly Item[]): Item[] =>
      items.filter((item) => !failed.has(item.userId));
    // not awaited either: the brief is stored already and a slow model must not hold up reminders
    for (const item of fired(lines))
      void addBriefLine(this.briefAi, item, (message) => this.logger.warn(message)).catch(
        (error: unknown) => this.logger.error(`brief line was lost: ${String(error)}`),
      );
    await journalBriefs(this.prisma, fired(briefs));
    for (const context of fired(tidies))
      void runAsUser(context.userId, { type: "system" }, () =>
        runMemoryTidy(this.briefAi, context),
      ).catch((error: unknown) => this.logger.error(`memory tidy failed: ${String(error)}`));
    // not awaited: a slow automation must not hold up reminders
    const automations = fired(due);
    if (automations.length > 0) {
      void runDue(this.prisma, this.modules, automations).catch((error: unknown) =>
        this.logger.error(`automations failed: ${String(error)}`),
      );
    }
  }

  /** a failure here must not stop reminders and notifications */
  private async prepare(): Promise<void> {
    try {
      // a user who appeared since the last pass gets the briefs as the spec lists them: morning on, evening off
      for (const brief of BRIEFS) await ensureDailyJob(this.prisma, brief);
      await ensureMemoryTidyJob(this.prisma);
      await syncAutomations(this.prisma, this.modules);
    } catch (error: unknown) {
      this.logger.error(
        `schedules were not made: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /** Old audit and log entries, ended sessions, left plans and cards; hourly is often enough */
  private async sweep(): Promise<void> {
    const now = Date.now();
    if (now - this.lastSweep < SWEEP_EVERY_MS) return;
    this.lastSweep = now;
    await rememberDefaultRetention(this.prisma, this.options.auditRetentionDays);
    const removed = await purgeAudit(this.prisma, (await auditRetention(this.prisma)).days);
    if (removed > 0) this.logger.log(`removed ${removed} old audit entries`);
    await purgeLogs(this.prisma, LOG_RETENTION_DAYS);
    await purgeSessions(this.prisma);
    const stale = await expireStale(this.prisma);
    if (stale.cards + stale.plans > 0)
      this.logger.log(`dropped ${stale.cards} unanswered card(s), ${stale.plans} left plan(s)`);
    this.measure();
  }

  /** beside the cycle: reminders never wait for a count of bytes */
  private measure(): void {
    if (this.measuring || this.stopped) return;
    this.measuring = true;
    void measureModuleData({ prisma: this.prisma, ...this.options.moduleData }, (slug, error) =>
      this.logger.warn(`the data of ${slug} was not measured: ${String(error)}`),
    )
      .catch((error: unknown) => this.logger.error(`module data not measured: ${String(error)}`))
      .finally(() => (this.measuring = false));
  }

  private async deliver(): Promise<void> {
    const telegram = await this.telegram.sender();
    if (!telegram) return this.push.withoutTelegram();
    // the ones with buttons belong to the process that owns the bot (ADR-0031)
    for (const item of await claimUndelivered(this.prisma, new Date(), { kind: "plain" })) {
      const path = this.modules.linkOf(item.ref);
      try {
        const messageId = await telegram.send(item.telegramId, {
          title: item.title,
          body: item.body,
          ...(hasMarkdownBody(item.ref) && { markdown: true }),
          // a critical notice (security, spending limit) is not something to put off
          ...(!item.critical && { notificationId: item.id }),
          ...(item.actions !== null && {
            actions: { notificationId: item.id, list: item.actions },
          }),
          ...(item.telegramMessageId !== null && { editMessageId: item.telegramMessageId }),
          locale: toLocale(item.language),
          ...(path !== null && { path }),
        });
        await markDelivered(this.prisma, item.id, new Date(), {
          version: item.createdAt,
          messageId,
        });
        await noteBotReach(this.prisma, item.userId, false);
      } catch (error: unknown) {
        // the web says so with a banner until a message goes through again
        if (isBotBlocked(error)) await noteBotReach(this.prisma, item.userId, true);
        // the attempt was counted when it was claimed; after a few the notification stays in the app only
        this.logger.warn(
          `telegram send failed: ${error instanceof Error ? error.message : String(error)}`,
        );
        // a critical or urgent one Telegram will not take goes to the browsers instead (spec 9.4)
        if ((item.critical || item.urgent) && (item.lastAttempt || isBotBlocked(error)))
          await this.push.deliver(item);
      }
    }
  }

  onApplicationShutdown(): void {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
  }
}

@Module({})
export class SchedulerModule {
  static forRoot(options: SchedulerOptions): DynamicModule {
    return {
      module: SchedulerModule,
      providers: [{ provide: OPTIONS, useValue: options }, SchedulerWorker],
    };
  }
}

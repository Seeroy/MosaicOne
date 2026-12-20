import { AdminOnly, type Database, Endpoint, InjectPrisma, RequestContext } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { Controller, Get, Query } from "@nestjs/common";
import { z } from "zod";
import { QueuesService } from "./queues.service.ts";
import { TokenSection } from "../auth/token-scope.ts";
import { QueueListSchema } from "./queue.schemas.ts";

const LogEntrySchema = z
  .object({
    id: z.uuid(),
    level: z.enum(["warn", "error"]),
    process: z.string(),
    context: z.string().nullable(),
    moduleId: z.string().nullable(),
    requestId: z.string().nullable(),
    runId: z.string().nullable(),
    /** the record is about another account: its words are not shown */
    hidden: z.boolean(),
    message: z.string(),
    stack: z.string().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "LogEntry" });

const LogListSchema = z
  .object({ entries: z.array(LogEntrySchema), nextCursor: z.uuid().nullable() })
  .meta({ id: "LogList" });

const LogQuerySchema = z.object({
  level: z.enum(["warn", "error"]).optional(),
  process: z.string().max(30).optional(),
  moduleId: z.string().max(60).optional(),
  q: z.string().max(100).optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

const RunViewSchema = z
  .object({
    id: z.uuid(),
    conversationId: z.uuid(),
    status: z.string(),
    steps: z.number().int(),
    toolCalls: z.number().int(),
    errorCode: z.string().nullable(),
    errorDetail: z.string().nullable(),
    startedAt: z.date().nullable(),
    finishedAt: z.date().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "RunSummary" });

const RunListSchema = z
  .object({ runs: z.array(RunViewSchema), nextCursor: z.uuid().nullable() })
  .meta({ id: "RunList" });

const RunQuerySchema = z.object({
  /** one run, for a link that leads to it */
  runId: z.uuid().optional(),
  status: z
    .enum([
      "queued",
      "running",
      "awaiting_confirmation",
      "completed",
      "failed",
      "stopped",
      "interrupted",
    ])
    .optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

const AutomationLogSchema = z
  .object({
    id: z.uuid(),
    source: z.string(),
    key: z.string(),
    title: z.string(),
    trigger: z.enum(["schedule", "manual"]),
    status: z.enum(["running", "completed", "failed", "skipped"]),
    /** why a run was skipped (missed, limit_day, limit_period) or that it had nothing to send (empty) */
    reason: z.string().nullable(),
    error: z.string().nullable(),
    startedAt: z.date().nullable(),
    finishedAt: z.date().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "AutomationLogEntry" });

const AutomationLogListSchema = z
  .object({ runs: z.array(AutomationLogSchema), nextCursor: z.uuid().nullable() })
  .meta({ id: "AutomationLogList" });

const AutomationLogQuerySchema = z.object({
  status: z.enum(["running", "completed", "failed", "skipped"]).optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

@TokenSection("journal")
@Controller("logs")
export class LogsController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly queueStates: QueuesService,
  ) {}

  @Get("automations")
  @Endpoint({
    operationId: "listAutomationRuns",
    summary: "The journal of automations, the skipped runs with their reason, newest first",
    response: AutomationLogListSchema,
  })
  async automations(
    @Query({ schema: AutomationLogQuerySchema }) query: z.output<typeof AutomationLogQuerySchema>,
  ): Promise<z.output<typeof AutomationLogListSchema>> {
    const rows = await this.prisma.automationRun.findMany({
      where: {
        ...(query.status && { status: query.status }),
        ...(query.cursor && { id: { lt: query.cursor } }),
      },
      orderBy: { id: "desc" },
      take: query.limit + 1,
    });
    const page = rows.slice(0, query.limit);
    return {
      runs: page.map((row) => ({
        id: row.id,
        source: row.source,
        key: row.key,
        title: row.title,
        trigger: row.trigger === "manual" ? "manual" : "schedule",
        status: row.status,
        reason: row.reason,
        error: row.error,
        startedAt: row.startedAt,
        finishedAt: row.finishedAt,
        createdAt: row.createdAt,
      })),
      nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  @AdminOnly()
  @Get("queues")
  @Endpoint({
    operationId: "listQueues",
    summary: "Background queues with their counts and latest failures",
    response: QueueListSchema,
  })
  async queues(): Promise<z.output<typeof QueueListSchema>> {
    return { queues: await this.queueStates.list(RequestContext.userId()) };
  }

  @Get("errors")
  @Endpoint({
    operationId: "listLogs",
    summary: "Warnings and errors of the api, the worker and modules, newest first",
    response: LogListSchema,
  })
  async errors(
    @Query({ schema: LogQuerySchema }) query: z.output<typeof LogQuerySchema>,
  ): Promise<z.output<typeof LogListSchema>> {
    const me = RequestContext.userId();
    const administrator = RequestContext.current()?.administrator === true;
    // the words of a record are its subject's: others see none, the administrator only that it happened
    const readable: Prisma.AppLogWhereInput = administrator
      ? { OR: [{ userId: null }, { userId: me }] }
      : { userId: me };
    const where: Prisma.AppLogWhereInput = {
      // a search over what is hidden would give it away letter by letter
      ...((!administrator || query.q) && { AND: [readable] }),
      ...(query.level && { level: query.level }),
      ...(query.process && { process: query.process }),
      ...(query.moduleId && { moduleId: query.moduleId }),
      ...(query.q && { message: { contains: query.q, mode: "insensitive" } }),
      ...(query.cursor && { id: { lt: query.cursor } }),
    };
    const rows = await this.prisma.appLog.findMany({
      where,
      orderBy: { id: "desc" },
      take: query.limit + 1,
    });
    const page = rows.slice(0, query.limit);
    return {
      entries: page.map((row) => {
        const hidden = row.userId !== null && row.userId !== me;
        return {
          id: row.id,
          level: row.level === "error" ? "error" : "warn",
          process: row.process,
          context: row.context,
          moduleId: row.moduleId,
          requestId: row.requestId,
          runId: hidden ? null : row.runId,
          message: hidden ? "" : row.message,
          stack: hidden ? null : row.stack,
          hidden,
          createdAt: row.createdAt,
        };
      }),
      nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  @Get("runs")
  @Endpoint({
    operationId: "listRuns",
    summary: "Runs of the agent with their steps, tools, status and error",
    response: RunListSchema,
  })
  async runs(
    @Query({ schema: RunQuerySchema }) query: z.output<typeof RunQuerySchema>,
  ): Promise<z.output<typeof RunListSchema>> {
    const rows = await this.prisma.agentRun.findMany({
      where: {
        ...(query.status && { status: query.status }),
        ...((query.runId || query.cursor) && {
          id: {
            ...(query.runId && { equals: query.runId }),
            ...(query.cursor && { lt: query.cursor }),
          },
        }),
      },
      orderBy: { id: "desc" },
      take: query.limit + 1,
    });
    const page = rows.slice(0, query.limit);
    const counts = await this.prisma.toolCall.groupBy({
      by: ["runId"],
      where: { runId: { in: page.map((row) => row.id) } },
      _count: { _all: true },
    });
    const calls = new Map(counts.map((item) => [item.runId, item._count._all]));
    return {
      runs: page.map((row) => ({
        id: row.id,
        conversationId: row.conversationId,
        status: row.status,
        steps: row.steps,
        toolCalls: calls.get(row.id) ?? 0,
        errorCode: row.errorCode,
        errorDetail: row.errorDetail,
        startedAt: row.startedAt,
        finishedAt: row.finishedAt,
        createdAt: row.createdAt,
      })),
      nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
    };
  }
}

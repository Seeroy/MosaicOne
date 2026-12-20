import {
  AdminOnly,
  AppError,
  Audit,
  auditRetention,
  chooseAuditRetention,
  CommonErrors,
  type Database,
  diffChanges,
  Endpoint,
  InjectPrisma,
  RequestContext,
} from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { AuthErrors } from "../auth/auth.errors.ts";
import { SessionOnly, TokenSection } from "../auth/token-scope.ts";
import { SecurityService } from "../security/security.service.ts";
import {
  FilterSchema,
  ACTORS,
  ListSchema,
  ListQuerySchema,
  ExportSchema,
  ExportBodySchema,
  StorageSchema,
  StorageBodySchema,
  EntrySchema,
  AdminListQuerySchema,
  AdminListSchema,
  ChangesSchema,
} from "./audit.schemas.ts";
import { toView, csvCell } from "./audit-view.ts";

const EXPORT_LIMIT = 10_000;

@TokenSection("journal")
@Controller("audit")
export class AuditController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly security: SecurityService,
  ) {}

  private where(filter: z.output<typeof FilterSchema>): Prisma.AuditLogWhereInput {
    return {
      ...(filter.category && { category: filter.category }),
      ...(filter.source && { source: filter.source }),
      ...(filter.moduleId && { moduleId: filter.moduleId }),
      ...(filter.result && { result: filter.result }),
      ...(filter.performer && { actor: { in: [...ACTORS[filter.performer]] } }),
      ...((filter.from || filter.to) && {
        createdAt: {
          ...(filter.from && { gte: filter.from }),
          ...(filter.to && { lte: filter.to }),
        },
      }),
      ...(filter.q && {
        OR: [
          { action: { contains: filter.q, mode: "insensitive" } },
          { resourceName: { contains: filter.q, mode: "insensitive" } },
          { resourceId: { contains: filter.q, mode: "insensitive" } },
        ],
      }),
    };
  }

  private async performers(
    filter: z.output<typeof FilterSchema>,
  ): Promise<z.output<typeof ListSchema>["performers"]> {
    const where = this.where(filter);
    const count = (performer: keyof typeof ACTORS): Promise<number> =>
      this.prisma.auditLog.count({
        where: { ...where, actor: { in: [...ACTORS[performer]] } },
      });
    const [all, owner, agent, system] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      count("owner"),
      count("agent"),
      count("system"),
    ]);
    return { all, owner, agent, system };
  }

  @Get()
  @Endpoint({
    operationId: "listAudit",
    summary: "Audit entries, newest first, with filters and a cursor",
    response: ListSchema,
  })
  async list(
    @Query({ schema: ListQuerySchema }) query: z.output<typeof ListQuerySchema>,
  ): Promise<z.output<typeof ListSchema>> {
    const { cursor, limit, ...filter } = query;
    const rows = await this.prisma.auditLog.findMany({
      where: { ...this.where(filter), ...(cursor && { id: { lt: cursor } }) },
      orderBy: { id: "desc" },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const categories = await this.prisma.auditLog.groupBy({
      by: ["category"],
      orderBy: { category: "asc" },
    });
    const [performers, total] = await Promise.all([
      this.performers({ ...filter, performer: undefined }),
      this.prisma.auditLog.count(),
    ]);
    return {
      entries: page.map(toView),
      nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
      categories: categories.map((item) => item.category),
      performers,
      total,
    };
  }

  // a POST, so the export itself is written to the log like any other action
  @TokenSection("journal", "read")
  @Post("export")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "exportAudit",
    summary: "The entries that match the filters as a CSV or JSON file",
    response: ExportSchema,
  })
  async export(
    @Body({ schema: ExportBodySchema }) body: z.output<typeof ExportBodySchema>,
  ): Promise<z.output<typeof ExportSchema>> {
    const { format, ...filter } = body;
    const rows = await this.prisma.auditLog.findMany({
      where: this.where(filter),
      orderBy: { id: "desc" },
      take: EXPORT_LIMIT,
    });
    const entries = rows.map(toView);
    RequestContext.auditNote({ details: { format, entries: entries.length } });
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === "json") {
      return {
        filename: `audit-${stamp}.json`,
        contentType: "application/json",
        content: JSON.stringify(entries, null, 2),
      };
    }
    const header = [
      "time",
      "action",
      "category",
      "source",
      "actor",
      "module",
      "resource",
      "name",
      "result",
      "error",
      "changes",
    ];
    const lines = entries.map((entry) =>
      [
        entry.createdAt.toISOString(),
        entry.action,
        entry.category,
        entry.source,
        entry.actor,
        entry.moduleId,
        [entry.resourceType, entry.resourceId].filter(Boolean).join(":"),
        entry.resourceName,
        entry.result,
        entry.error,
        entry.changes.length > 0 ? entry.changes : null,
      ]
        .map(csvCell)
        .join(","),
    );
    return {
      filename: `audit-${stamp}.csv`,
      contentType: "text/csv",
      content: [header.join(","), ...lines].join("\n"),
    };
  }

  private async storageView(): Promise<z.output<typeof StorageSchema>> {
    const [retention, entries, oldest] = await Promise.all([
      auditRetention(this.prisma),
      this.prisma.auditLog.count(),
      this.prisma.auditLog.findFirst({
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
    ]);
    return {
      retentionDays: retention.days,
      defaultDays: retention.defaultDays,
      chosen: retention.chosen,
      entries,
      oldestAt: oldest?.createdAt ?? null,
    };
  }

  // before ":id", so that "administrators" is not taken for an id
  @AdminOnly()
  @SessionOnly()
  @Get("administrators")
  @Endpoint({
    operationId: "listAdminAudit",
    summary:
      "What administrators did to accounts and to the hub: who, what, when and to whom, never content",
    response: AdminListSchema,
  })
  async administrators(
    @Query({ schema: AdminListQuerySchema }) query: z.output<typeof AdminListQuerySchema>,
  ): Promise<z.output<typeof AdminListSchema>> {
    const rows = await this.prisma.adminAuditLog.findMany({
      where: {
        ...(query.accountId && { targetUserId: query.accountId }),
        ...(query.cursor && { id: { lt: query.cursor } }),
      },
      orderBy: { id: "desc" },
      take: query.limit + 1,
    });
    const page = rows.slice(0, query.limit);
    return {
      entries: page.map((row) => ({
        id: row.id,
        adminName: row.adminName,
        action: row.action,
        category: row.category,
        targetUserId: row.targetUserId,
        targetName: row.targetName,
        resourceType: row.resourceType,
        resourceName: row.resourceName,
        changes: ChangesSchema.catch([]).parse(row.changes),
        result: row.result === "failed" ? "failed" : "success",
        error: row.error,
        createdAt: row.createdAt,
      })),
      nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  // before ":id", so that "storage" is not taken for an id
  @Get("storage")
  @Endpoint({
    operationId: "getAuditStorage",
    summary: "How long the audit log is kept and how much it holds",
    response: StorageSchema,
  })
  storage(): Promise<z.output<typeof StorageSchema>> {
    return this.storageView();
  }

  @AdminOnly()
  // a shorter window deletes history, which no program holding a token may decide
  @SessionOnly()
  @Audit({ action: "audit.retention", category: "security", resourceType: "setting" })
  @Put("storage")
  @Endpoint({
    operationId: "updateAuditStorage",
    summary:
      "Choose how long the audit log is kept; null goes back to the default of the server. Shortening it needs a fresh code while the second factor is on",
    response: StorageSchema,
  })
  async keep(
    @Body({ schema: StorageBodySchema }) body: z.output<typeof StorageBodySchema>,
  ): Promise<z.output<typeof StorageSchema>> {
    const before = await auditRetention(this.prisma);
    // only a shorter window erases history; the step-up stays open while the second factor is off
    if (
      (body.retentionDays ?? before.defaultDays) < before.days &&
      !(await this.security.isStepUpOpen(RequestContext.userId(), RequestContext.sessionId()))
    ) {
      throw new AppError(AuthErrors.STEP_UP_REQUIRED);
    }
    await chooseAuditRetention(this.prisma, body.retentionDays);
    const after = await auditRetention(this.prisma);
    RequestContext.auditNote({
      changes: diffChanges({ retentionDays: before.days }, { retentionDays: after.days }),
    });
    return this.storageView();
  }

  @Get(":id")
  @Endpoint({
    operationId: "getAuditEntry",
    summary: "One audit entry",
    response: EntrySchema,
  })
  async get(@Param("id", { schema: z.uuid() }) id: string): Promise<z.output<typeof EntrySchema>> {
    const row = await this.prisma.auditLog.findUnique({ where: { id } });
    if (!row) throw new AppError(CommonErrors.NOT_FOUND);
    return toView(row);
  }
}

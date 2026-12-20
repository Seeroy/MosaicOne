import {
  AgentErrors,
  clearPageState,
  findPage,
  homeSideOf,
  pageScope,
  readPageState,
  removePageState,
  writePageState,
} from "@mosaic/agent";
import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  RateLimiter,
  recordAudit,
  RequestContext,
  requireRight,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { Body, Controller, Delete, Get, Param, Put, Query } from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import {
  PageStorageClearedSchema,
  PageStorageDoneSchema,
  PageStorageSchema,
  StorageKeySchema,
  StorageQuerySchema,
  StorageValueBodySchema,
} from "./pages.schemas.ts";

const artifact = z.uuid();
const DAY_MS = 86_400_000;
const WRITE_ACTION = "page.storage.write";

const WRITE_LIMIT = { name: "page-storage-write", max: 120, windowSeconds: 60 } as const;
const READ_LIMIT = { name: "page-storage-read", max: 240, windowSeconds: 60 } as const;

type Query_ = z.output<typeof StorageQuerySchema>;

/** browser session only: a token for artifacts must not read what a page saved from data (ADR-0055) */
@SessionOnly()
@Controller("artifacts/:id/storage")
export class PageStorageController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly limiter: RateLimiter,
  ) {}

  private async scope(
    artifactId: string,
    query: Query_,
    limit: typeof WRITE_LIMIT | typeof READ_LIMIT,
  ): Promise<string> {
    const hit = await this.limiter.hit(limit, `${RequestContext.userId()}:${artifactId}`);
    if (!hit.allowed) {
      throw new AppError(CommonErrors.RATE_LIMITED, {
        params: { retryAfterSeconds: hit.retryAfterSeconds },
      });
    }
    // a version is named by a widget that reads data, plain storage belongs to any page the user opens
    if (query.versionId !== undefined)
      await requireRight(this.prisma, RequestContext.userId(), "htmlWidgets");
    return pageScope(this.prisma, homeSideOf(this.modules), artifactId, query.versionId);
  }

  // a game saves many times a minute: the journal names the page once a day, not every save
  private async journal(artifactId: string): Promise<void> {
    const userId = RequestContext.userId();
    const recent = await this.prisma.auditLog.findFirst({
      where: {
        action: WRITE_ACTION,
        resourceId: artifactId,
        createdAt: { gt: new Date(Date.now() - DAY_MS) },
      },
      select: { id: true },
    });
    if (recent) return;
    const page = await findPage(this.prisma, artifactId);
    await recordAudit(this.prisma, {
      userId,
      action: WRITE_ACTION,
      category: "artifacts",
      source: RequestContext.current()?.channel === "miniapp" ? "miniapp" : "web",
      actor: "owner",
      resourceType: "artifact",
      resourceId: artifactId,
      resourceName: page?.title,
      result: "success",
    });
  }

  @Get()
  @Endpoint({
    operationId: "readPageStorage",
    summary: "Everything an HTML page keeps",
    response: PageStorageSchema,
    errors: [CommonErrors.NOT_FOUND, AgentErrors.PAGE_ACCESS_OUTDATED, CommonErrors.RATE_LIMITED],
  })
  async read(
    @Param("id", { schema: artifact }) id: string,
    @Query({ schema: StorageQuerySchema }) query: Query_,
  ): Promise<z.output<typeof PageStorageSchema>> {
    const scope = await this.scope(id, query, READ_LIMIT);
    return { entries: await readPageState(this.prisma, id, scope) };
  }

  @Audit({ skip: true })
  @Put(":key")
  @Endpoint({
    operationId: "writePageStorage",
    summary: "Save one value of an HTML page",
    response: PageStorageDoneSchema,
    errors: [
      CommonErrors.NOT_FOUND,
      AgentErrors.PAGE_ACCESS_OUTDATED,
      AgentErrors.PAGE_STORAGE_FULL,
      CommonErrors.RATE_LIMITED,
    ],
  })
  async write(
    @Param("id", { schema: artifact }) id: string,
    @Param("key", { schema: StorageKeySchema }) key: string,
    @Query({ schema: StorageQuerySchema }) query: Query_,
    @Body({ schema: StorageValueBodySchema }) body: z.output<typeof StorageValueBodySchema>,
  ): Promise<z.output<typeof PageStorageDoneSchema>> {
    const scope = await this.scope(id, query, WRITE_LIMIT);
    await writePageState(this.prisma, RequestContext.userId(), id, scope, key, body.value);
    await this.journal(id);
    return { done: true };
  }

  @Audit({ skip: true })
  @Delete(":key")
  @Endpoint({
    operationId: "removePageStorage",
    summary: "Forget one value of an HTML page",
    status: 200,
    response: PageStorageDoneSchema,
    errors: [CommonErrors.NOT_FOUND, AgentErrors.PAGE_ACCESS_OUTDATED, CommonErrors.RATE_LIMITED],
  })
  async remove(
    @Param("id", { schema: artifact }) id: string,
    @Param("key", { schema: StorageKeySchema }) key: string,
    @Query({ schema: StorageQuerySchema }) query: Query_,
  ): Promise<z.output<typeof PageStorageDoneSchema>> {
    const scope = await this.scope(id, query, WRITE_LIMIT);
    await removePageState(this.prisma, id, scope, key);
    await this.journal(id);
    return { done: true };
  }

  @Audit({ action: "page.storage.clear", category: "artifacts", resourceType: "artifact" })
  @Delete()
  @Endpoint({
    operationId: "clearPageStorage",
    summary: "Forget everything an HTML page keeps, in the trash or not",
    status: 200,
    response: PageStorageClearedSchema,
    errors: [CommonErrors.NOT_FOUND],
  })
  async clear(
    @Param("id", { schema: artifact }) id: string,
  ): Promise<z.output<typeof PageStorageClearedSchema>> {
    const found = await this.prisma.artifact.findFirst({
      where: { id, memoryPath: null },
      select: { title: true },
    });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    RequestContext.auditNote({ resourceName: found.title });
    return { removed: await clearPageState(this.prisma, id) };
  }
}

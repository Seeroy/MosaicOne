import { MemoryPathSchema, MAX_MEMORY_FILE_CHARS } from "@mosaic/agent";
import { MemoryFolder } from "@mosaic/artifacts";
import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  diffChanges,
  Endpoint,
  InjectPrisma,
  RequestContext,
} from "@mosaic/core";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import { memoryChange } from "./memory-change.ts";
import { MemoryChangeSchema } from "./memory.schemas.ts";

const FileInfoSchema = z
  .object({
    path: z.string(),
    summary: z.string(),
    alwaysInContext: z.boolean(),
    size: z.number().int(),
  })
  .meta({ id: "MemoryFileInfo" });

const FileListSchema = z.object({ files: z.array(FileInfoSchema) }).meta({ id: "MemoryFileList" });

const VersionSchema = z.object({
  id: z.uuid(),
  content: z.string(),
  /** `owner`, `restore` or `agent:run:<id>` */
  source: z.string(),
  createdAt: z.date(),
});

const FileSchema = z
  .object({
    path: z.string(),
    content: z.string(),
    alwaysInContext: z.boolean(),
    updatedAt: z.date(),
    /** newest first, the first one is current; a restore adds it as a new version */
    versions: z.array(VersionSchema),
  })
  .meta({ id: "MemoryFile" });

const PathQuery = z.object({ path: MemoryPathSchema });

const WriteBodySchema = z
  .object({
    path: MemoryPathSchema,
    content: z.string().max(MAX_MEMORY_FILE_CHARS),
    alwaysInContext: z.boolean().optional(),
  })
  .meta({ id: "MemoryWrite" });

const RestoreBodySchema = z
  .object({ path: MemoryPathSchema, versionId: z.uuid() })
  .meta({ id: "MemoryRestore" });

const VERSIONS_SHOWN = 30;

/** the same Markdown files the agent edits (ADR-0018) */
@TokenSection("memory")
@Controller("memory")
export class MemoryController {
  private readonly memory: MemoryFolder;

  constructor(@InjectPrisma() private readonly prisma: Database) {
    this.memory = new MemoryFolder(prisma);
  }

  @Get("files")
  @Endpoint({
    operationId: "listMemoryFiles",
    summary: "The memory files with their first line",
    response: FileListSchema,
  })
  async list(): Promise<z.output<typeof FileListSchema>> {
    return { files: await this.memory.list() };
  }

  @Get("file")
  @Endpoint({
    operationId: "getMemoryFile",
    summary: "One memory file with its versions",
    response: FileSchema,
  })
  async file(
    @Query({ schema: PathQuery }) query: z.output<typeof PathQuery>,
  ): Promise<z.output<typeof FileSchema>> {
    const file = await this.memory.history(query.path, VERSIONS_SHOWN);
    if (!file) throw new AppError(CommonErrors.NOT_FOUND);
    return file;
  }

  @Get("changes/:toolCallId")
  @Endpoint({
    operationId: "getMemoryChange",
    summary: "What one call of a memory tool changed or proposes, as two texts to compare",
    response: MemoryChangeSchema,
  })
  async change(
    @Param("toolCallId", { schema: idParam }) toolCallId: string,
  ): Promise<z.output<typeof MemoryChangeSchema>> {
    const change = await memoryChange(this.prisma, this.memory, toolCallId);
    if (!change) throw new AppError(CommonErrors.NOT_FOUND);
    return change;
  }

  @Audit({ action: "memory.write", category: "memory", resourceType: "memory_file" })
  @Put("file")
  @Endpoint({
    operationId: "writeMemoryFile",
    summary: "Create a file or replace its text; the old text stays as a version",
    response: FileInfoSchema,
  })
  async write(
    @Body({ schema: WriteBodySchema }) body: z.output<typeof WriteBodySchema>,
  ): Promise<z.output<typeof FileInfoSchema>> {
    const before = await this.memory.read(body.path);
    await this.memory.write(body.path, body.content, {
      source: "owner",
      ...(body.alwaysInContext !== undefined && { alwaysInContext: body.alwaysInContext }),
    });
    const info = (await this.memory.list()).find((item) => item.path === body.path);
    if (!info) throw new AppError(CommonErrors.NOT_FOUND);
    RequestContext.auditNote({
      resourceName: body.path,
      changes: diffChanges(
        { content: before?.content ?? null, alwaysInContext: before?.alwaysInContext ?? null },
        { content: body.content, alwaysInContext: info.alwaysInContext },
      ),
    });
    return info;
  }

  @Audit({ action: "memory.restore", category: "memory", resourceType: "memory_file" })
  @Post("restore")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "restoreMemoryVersion",
    summary: "Put an earlier text of a file back, as a new version",
    response: FileInfoSchema,
    status: HttpStatus.OK,
  })
  async restore(
    @Body({ schema: RestoreBodySchema }) body: z.output<typeof RestoreBodySchema>,
  ): Promise<z.output<typeof FileInfoSchema>> {
    const text = await this.memory.versionText(body.path, body.versionId);
    if (text === null) throw new AppError(CommonErrors.NOT_FOUND);
    await this.memory.write(body.path, text, { source: "restore" });
    RequestContext.auditNote({ resourceName: body.path, details: { versionId: body.versionId } });
    const info = (await this.memory.list()).find((item) => item.path === body.path);
    if (!info) throw new AppError(CommonErrors.NOT_FOUND);
    return info;
  }

  @Audit({ action: "memory.delete", category: "memory", resourceType: "memory_file" })
  @Delete("file")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "deleteMemoryFile",
    summary: "Remove a file; its versions are kept",
    status: HttpStatus.NO_CONTENT,
  })
  async remove(@Query({ schema: PathQuery }) query: z.output<typeof PathQuery>): Promise<void> {
    RequestContext.auditNote({ resourceName: query.path });
    if (!(await this.memory.remove(query.path, "owner")))
      throw new AppError(CommonErrors.NOT_FOUND);
  }
}

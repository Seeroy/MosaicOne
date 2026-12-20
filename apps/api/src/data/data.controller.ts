import { STORAGE_ERRORS } from "@mosaic/artifacts";
import { AppError, Audit, CommonErrors, Endpoint, RequestContext } from "@mosaic/core";
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  StreamableFile,
} from "@nestjs/common";
import { z } from "zod";
import { StepUp } from "../security/step-up.decorator.ts";
import { DataService, type DeleteScope } from "./data.service.ts";
import { SessionOnly } from "../auth/token-scope.ts";
import type { HeaderResponse } from "../http/header-response.ts";

const DeleteBodySchema = z
  .object({
    scope: z.enum(["all", "module", "period"]),
    /** the slug of the module whose data goes, for scope `module` */
    module: z
      .string()
      .regex(/^[a-z][a-z0-9-]*$/)
      .optional(),
    /** everything older than this goes, for scope `period` */
    before: z.iso.datetime({ offset: true }).optional(),
    /** the word typed to confirm: "delete" or "удалить" */
    confirm: z.string(),
  })
  .meta({ id: "DeleteDataRequest" });

const DeletedSchema = z
  .object({ deleted: z.record(z.string(), z.number().int()) })
  .meta({ id: "DataDeleted" });

const ExportSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(["queued", "running", "ready", "failed", "expired"]),
    bytes: z.number().int().nullable(),
    createdAt: z.date(),
    /** until when the file can be downloaded */
    expiresAt: z.date().nullable(),
  })
  .meta({ id: "DataExport" });

const ExportListSchema = z
  .object({ exports: z.array(ExportSchema) })
  .meta({ id: "DataExportList" });

type Delete = z.output<typeof DeleteBodySchema>;

function scopeOf(body: Delete): DeleteScope {
  if (body.scope === "all") return { kind: "all" };
  if (body.scope === "module" && body.module) return { kind: "module", slug: body.module };
  if (body.scope === "period" && body.before)
    return { kind: "period", before: new Date(body.before) };
  throw new AppError(CommonErrors.VALIDATION_FAILED);
}

/** The owner's data out and gone (spec 11.7): both need a fresh second-factor code */
@SessionOnly()
@Controller("data")
export class DataController {
  constructor(private readonly data: DataService) {}

  @StepUp()
  @Audit({ action: "data.export", category: "data", resourceType: "export" })
  @Post("export")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "requestDataExport",
    summary:
      "Queue an export of everything of the owner: chats and memory in Markdown, artifacts, module data in JSON",
    response: ExportSchema,
    status: HttpStatus.ACCEPTED,
  })
  async requestExport(): Promise<z.output<typeof ExportSchema>> {
    const created = await this.data.requestExport();
    RequestContext.auditNote({ resourceId: created.id });
    return created;
  }

  @Get("exports")
  @Endpoint({
    operationId: "listDataExports",
    summary: "The latest exports and whether each can still be downloaded",
    response: ExportListSchema,
  })
  async exports(): Promise<z.output<typeof ExportListSchema>> {
    return { exports: await this.data.exports() };
  }

  @StepUp()
  @Audit({ action: "data.export.download", category: "data", resourceType: "export" })
  @Post("exports/:id/download")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  @Endpoint({
    operationId: "downloadDataExport",
    summary: "The zip of a ready export, for 24 hours after it was built (needs a fresh code)",
    errors: [...STORAGE_ERRORS],
    binary: { contentType: "application/zip" },
    status: HttpStatus.OK,
  })
  async download(
    @Param("id", { schema: z.uuid() }) id: string,
    @Res({ passthrough: true }) response: HeaderResponse,
  ): Promise<StreamableFile> {
    const file = await this.data.exportFile(id);
    response.setHeader(
      "Content-Disposition",
      `attachment; filename="mosaicone-export-${file.day}.zip"`,
    );
    RequestContext.auditNote({ resourceId: id, details: { bytes: file.bytes.byteLength } });
    return new StreamableFile(file.bytes, { type: "application/zip" });
  }

  @StepUp()
  @Audit({ action: "data.delete", category: "data", resourceType: "data" })
  @Post("delete")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "deleteData",
    summary:
      "Delete all data (module secrets included), one module's data or everything before a date; the account and provider settings stay",
    response: DeletedSchema,
    status: HttpStatus.OK,
  })
  async delete(
    @Body({ schema: DeleteBodySchema }) body: Delete,
  ): Promise<z.output<typeof DeletedSchema>> {
    if (!["delete", "удалить"].includes(body.confirm.trim().toLowerCase()))
      throw new AppError(CommonErrors.VALIDATION_FAILED);
    const scope = scopeOf(body);
    const deleted = await this.data.deleteData(scope);
    RequestContext.auditNote({
      details: { scope: body.scope, module: body.module ?? null, deleted },
    });
    return { deleted };
  }
}

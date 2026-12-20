import {
  ArtifactErrors,
  STORAGE_ERRORS,
  ArtifactService,
  defaultMime,
  exportDocument,
  isTextMime,
  kindOf,
} from "@mosaic/artifacts";
import { AppError, type Database, Endpoint, InjectPrisma } from "@mosaic/core";
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
} from "@nestjs/common";
import { z } from "zod";
import {
  AffectedSchema,
  ArchiveQuerySchema,
  ArtifactDetailSchema,
  ArtifactListSchema,
  ArtifactOriginsSchema,
  ArtifactUsageSchema,
  ArtifactVersionListSchema,
  ArtifactViewSchema,
  BulkBodySchema,
  CreateArtifactBodySchema,
  ExportQuerySchema,
  ListQuerySchema,
  NewVersionBodySchema,
  OriginsQuerySchema,
  RestoreVersionBodySchema,
  UpdateArtifactBodySchema,
  VersionQuerySchema,
} from "./artifacts.schemas.ts";
import { SessionOnly, TokenSection } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import type { HeaderResponse } from "../http/header-response.ts";

/** the body schema guarantees exactly one of the two */
function contentOf(body: {
  content?: string | undefined;
  contentBase64?: string | undefined;
}): string | Uint8Array {
  if (body.content !== undefined) return body.content;
  return new Uint8Array(Buffer.from(body.contentBase64 ?? "", "base64"));
}

/** no public links (ADR-0016) */
@TokenSection("artifacts")
@Controller("artifacts")
export class ArtifactsController {
  constructor(
    private readonly artifacts: ArtifactService,
    @InjectPrisma() private readonly prisma: Database,
  ) {}

  @Get()
  @Endpoint({
    operationId: "listArtifacts",
    summary: "The library, or the trash, with filters and search",
    response: ArtifactListSchema,
  })
  async list(
    @Query({ schema: ListQuerySchema }) query: z.output<typeof ListQuerySchema>,
  ): Promise<z.output<typeof ArtifactListSchema>> {
    return this.artifacts.list(
      {
        q: query.q,
        kind: query.kind,
        source: query.source,
        moduleId: query.moduleId,
        conversationId: query.conversationId,
        tag: query.tag,
        pinned: query.pinned,
        trashed: query.trashed,
        from: query.from === undefined ? undefined : new Date(query.from),
        to: query.to === undefined ? undefined : new Date(query.to),
      },
      { limit: query.limit, offset: query.offset, sort: query.sort },
    );
  }

  // the fixed paths come before ":id", so that "usage" is not taken for an id
  @Get("usage")
  @Endpoint({
    operationId: "getArtifactUsage",
    summary: "How much of the storage quota the artifacts use",
    response: ArtifactUsageSchema,
  })
  async usage(): Promise<z.output<typeof ArtifactUsageSchema>> {
    return this.artifacts.usage();
  }

  // it names chats, which a token for artifacts alone has no right to read
  @SessionOnly()
  @Get("origins")
  @Endpoint({
    operationId: "listArtifactOrigins",
    summary: "The modules and chats the artifacts come from, for the filters",
    response: ArtifactOriginsSchema,
  })
  async origins(
    @Query({ schema: OriginsQuerySchema }) query: z.output<typeof OriginsQuerySchema>,
  ): Promise<z.output<typeof ArtifactOriginsSchema>> {
    const found = await this.artifacts.origins(query.trashed);
    const chats = await this.prisma.conversation.findMany({
      where: { id: { in: found.conversationIds }, kind: { in: ["main", "chat"] } },
      orderBy: { updatedAt: "desc" },
      select: { id: true, kind: true, title: true },
    });
    return {
      modules: found.modules,
      chats: chats.map((chat) => ({
        id: chat.id,
        kind: chat.kind === "main" ? "main" : "chat",
        title: chat.title,
      })),
    };
  }

  @Get("archive")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  @Endpoint({
    operationId: "downloadArtifactArchive",
    summary: "The latest versions of several artifacts as one zip",
    errors: [...STORAGE_ERRORS],
    binary: { contentType: "application/zip" },
  })
  async archive(
    @Query({ schema: ArchiveQuerySchema }) query: z.output<typeof ArchiveQuerySchema>,
    @Res({ passthrough: true }) response: HeaderResponse,
  ): Promise<StreamableFile> {
    const zip = await this.artifacts.archive(query.ids);
    response.setHeader("Content-Disposition", `attachment; filename="artifacts.zip"`);
    return new StreamableFile(zip, { type: "application/zip" });
  }

  @Post()
  @Endpoint({
    operationId: "createArtifact",
    summary: "Add a document or a file to the library",
    response: ArtifactViewSchema,
    errors: [
      ArtifactErrors.ARTIFACT_TOO_LARGE,
      ArtifactErrors.ARTIFACT_QUOTA_EXCEEDED,
      ...STORAGE_ERRORS,
    ],
  })
  async create(
    @Body({ schema: CreateArtifactBodySchema }) body: z.output<typeof CreateArtifactBodySchema>,
  ): Promise<z.output<typeof ArtifactViewSchema>> {
    const content = contentOf(body);
    const kind = body.kind ?? kindOf(body.mime ?? "", body.fileName ?? body.title);
    const mime = body.mime ?? defaultMime(kind);
    // text sent as a string must be a text type, or the version would hold text under an image mime
    if (typeof content === "string" && !isTextMime(mime)) {
      throw new AppError(ArtifactErrors.ARTIFACT_NOT_TEXT);
    }
    return this.artifacts.create({
      kind,
      title: body.title,
      content,
      mime,
      language: body.language,
      tags: body.tags,
      source: "owner",
      createdBy: "owner",
    });
  }

  @Post("bulk")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "bulkArtifacts",
    summary: "Trash, restore, delete for good, pin or tag many artifacts",
    response: AffectedSchema,
  })
  async bulk(
    @Body({ schema: BulkBodySchema }) body: z.output<typeof BulkBodySchema>,
  ): Promise<z.output<typeof AffectedSchema>> {
    switch (body.action) {
      case "trash":
        return { affected: await this.artifacts.trash(body.ids) };
      case "restore":
        return { affected: await this.artifacts.restore(body.ids) };
      case "purge":
        return { affected: await this.artifacts.purge(body.ids) };
      case "pin":
        return { affected: await this.artifacts.setPinned(body.ids, true) };
      case "unpin":
        return { affected: await this.artifacts.setPinned(body.ids, false) };
      case "tag":
        return {
          affected: await this.artifacts.tag(body.ids, { add: body.add, remove: body.remove }),
        };
      default:
        return body satisfies never;
    }
  }

  @Delete("trash")
  @Endpoint({
    operationId: "emptyArtifactTrash",
    summary: "Delete everything in the trash for good",
    status: HttpStatus.OK,
    response: AffectedSchema,
  })
  async emptyTrash(): Promise<z.output<typeof AffectedSchema>> {
    return { affected: await this.artifacts.emptyTrash() };
  }

  @Get(":id")
  @Endpoint({
    operationId: "getArtifact",
    summary: "One artifact with the text of a version (the latest by default)",
    response: ArtifactDetailSchema,
  })
  async get(
    @Param("id", { schema: idParam }) artifactId: string,
    @Query({ schema: VersionQuerySchema }) query: z.output<typeof VersionQuerySchema>,
  ): Promise<z.output<typeof ArtifactDetailSchema>> {
    return this.artifacts.read(artifactId, query.version);
  }

  @Patch(":id")
  @Endpoint({
    operationId: "updateArtifact",
    summary: "Rename, tag, pin or unpin an artifact",
    response: ArtifactViewSchema,
  })
  async update(
    @Param("id", { schema: idParam }) artifactId: string,
    @Body({ schema: UpdateArtifactBodySchema }) body: z.output<typeof UpdateArtifactBodySchema>,
  ): Promise<z.output<typeof ArtifactViewSchema>> {
    return this.artifacts.update(artifactId, body);
  }

  @Get(":id/versions")
  @Endpoint({
    operationId: "listArtifactVersions",
    summary: "The history of an artifact, newest first",
    response: ArtifactVersionListSchema,
  })
  async versions(
    @Param("id", { schema: idParam }) artifactId: string,
  ): Promise<z.output<typeof ArtifactVersionListSchema>> {
    return { versions: await this.artifacts.versions(artifactId) };
  }

  @Post(":id/versions")
  @Endpoint({
    operationId: "addArtifactVersion",
    summary: "Save a new version of an artifact",
    response: ArtifactViewSchema,
    errors: [
      ArtifactErrors.ARTIFACT_TOO_LARGE,
      ArtifactErrors.ARTIFACT_QUOTA_EXCEEDED,
      ...STORAGE_ERRORS,
    ],
  })
  async addVersion(
    @Param("id", { schema: idParam }) artifactId: string,
    @Body({ schema: NewVersionBodySchema }) body: z.output<typeof NewVersionBodySchema>,
  ): Promise<z.output<typeof ArtifactViewSchema>> {
    const content = contentOf(body);
    if (typeof content === "string") {
      const current = await this.artifacts.get(artifactId);
      if (!isTextMime(current.mime)) throw new AppError(ArtifactErrors.ARTIFACT_NOT_TEXT);
    }
    return this.artifacts.addVersion(artifactId, {
      content,
      title: body.title,
      note: body.note,
      createdBy: "owner",
    });
  }

  @Post(":id/restore-version")
  @Endpoint({
    operationId: "restoreArtifactVersion",
    summary: "Go back to an earlier version; it becomes the newest one",
    status: HttpStatus.OK,
    response: ArtifactViewSchema,
    errors: [ArtifactErrors.ARTIFACT_QUOTA_EXCEEDED, ...STORAGE_ERRORS],
  })
  async restoreVersion(
    @Param("id", { schema: idParam }) artifactId: string,
    @Body({ schema: RestoreVersionBodySchema }) body: z.output<typeof RestoreVersionBodySchema>,
  ): Promise<z.output<typeof ArtifactViewSchema>> {
    return this.artifacts.restoreVersion(artifactId, body.version, "owner");
  }

  @Get(":id/download")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  // the browser must never run a downloaded page in the app's origin
  @Header("Content-Security-Policy", "sandbox; default-src 'none'")
  @Endpoint({
    operationId: "downloadArtifact",
    summary: "The file of a version in its original format",
    errors: [...STORAGE_ERRORS],
    binary: { contentType: "application/octet-stream" },
  })
  async download(
    @Param("id", { schema: idParam }) artifactId: string,
    @Query({ schema: VersionQuerySchema }) query: z.output<typeof VersionQuerySchema>,
    @Res({ passthrough: true }) response: HeaderResponse,
  ): Promise<StreamableFile> {
    const file = await this.artifacts.readBytes(artifactId, query.version);
    response.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    );
    return new StreamableFile(file.bytes, { type: file.artifact.mime });
  }

  @Get(":id/export")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  @Endpoint({
    operationId: "exportArtifact",
    summary: "A Markdown document as a Word or PDF file",
    errors: [
      ArtifactErrors.ARTIFACT_NOT_DOCUMENT,
      ArtifactErrors.ARTIFACT_EXPORT_TOO_LARGE,
      ...STORAGE_ERRORS,
    ],
    binary: { contentType: "application/octet-stream" },
  })
  async export(
    @Param("id", { schema: idParam }) artifactId: string,
    @Query({ schema: ExportQuerySchema }) query: z.output<typeof ExportQuerySchema>,
    @Res({ passthrough: true }) response: HeaderResponse,
  ): Promise<StreamableFile> {
    const source = await this.artifacts.readBytes(artifactId, query.version);
    const file = await exportDocument(source, query.format);
    response.setHeader(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    );
    return new StreamableFile(file.bytes, { type: file.mime });
  }
}

import {
  ArtifactKindSchema,
  ArtifactSourceSchema,
  ExportFormatSchema,
  MAX_ARTIFACT_BYTES,
} from "@mosaic/artifacts";
import { z } from "zod";

// bytes go as base64 so the generated client can upload files, 25 MB makes under 34 MB of it
const MAX_BASE64_CHARS = Math.ceil((MAX_ARTIFACT_BYTES * 4) / 3) + 8;

export const ArtifactViewSchema = z
  .object({
    id: z.uuid(),
    kind: ArtifactKindSchema,
    title: z.string(),
    mime: z.string(),
    /** for `code`, e.g. "ts" */
    language: z.string().nullable(),
    /** who made it */
    source: ArtifactSourceSchema,
    /** the run, job or module record it came from */
    sourceRef: z.string().nullable(),
    conversationId: z.uuid().nullable(),
    messageId: z.uuid().nullable(),
    jobRunId: z.uuid().nullable(),
    /** slug of the module that made it */
    moduleId: z.string().nullable(),
    tags: z.array(z.string()),
    pinned: z.boolean(),
    /** the number of the latest version */
    version: z.number().int().nonnegative(),
    size: z.number().int().nonnegative(),
    createdAt: z.date(),
    updatedAt: z.date(),
    /** set while the artifact is in the trash */
    deletedAt: z.date().nullable(),
  })
  .meta({ id: "Artifact" });

const ArtifactListItemSchema = ArtifactViewSchema.extend({
  /** the matching piece of the text when the list was searched, otherwise null */
  snippet: z.string().nullable(),
}).meta({ id: "ArtifactListItem" });

export const ArtifactListSchema = z
  .object({ items: z.array(ArtifactListItemSchema), total: z.number().int().nonnegative() })
  .meta({ id: "ArtifactList" });

const VersionViewSchema = z
  .object({
    id: z.uuid(),
    n: z.number().int().positive(),
    size: z.number().int().nonnegative(),
    sha256: z.string(),
    /** `owner`, `agent:run:<id>`, `module:<slug>` */
    createdBy: z.string(),
    note: z.string(),
    createdAt: z.date(),
  })
  .meta({ id: "ArtifactVersion" });

export const ArtifactDetailSchema = z
  .object({
    artifact: ArtifactViewSchema,
    version: VersionViewSchema,
    /** the text of this version; null for an image, a PDF or another binary */
    text: z.string().nullable(),
  })
  .meta({ id: "ArtifactDetail" });

export const ArtifactVersionListSchema = z
  .object({ versions: z.array(VersionViewSchema) })
  .meta({ id: "ArtifactVersionList" });

export const ArtifactUsageSchema = z
  .object({
    /** the files of the library with their versions and the trash */
    usedBytes: z.number().int().nonnegative(),
    /** everything the account keeps, which is what its quota is measured against */
    accountBytes: z.number().int().nonnegative(),
    quotaBytes: z.number().int().positive(),
    /** how many artifacts are in the library */
    artifacts: z.number().int().nonnegative(),
    /** how many are in the trash */
    trashed: z.number().int().nonnegative(),
  })
  .meta({ id: "ArtifactUsage" });

export const AffectedSchema = z
  .object({ affected: z.number().int().nonnegative() })
  .meta({ id: "ArtifactsAffected" });

const Tags = z.array(z.string().trim().min(1).max(40)).max(10);

const Content = {
  /** the text, for a text kind */
  content: z.string().max(MAX_ARTIFACT_BYTES).optional(),
  /** the bytes in base64, for an image, a PDF or any file */
  contentBase64: z.string().max(MAX_BASE64_CHARS).optional(),
};

export const CreateArtifactBodySchema = z
  .object({
    /** omitted: chosen from the mime type and the file name */
    kind: ArtifactKindSchema.optional(),
    title: z.string().trim().min(1).max(200),
    ...Content,
    mime: z.string().trim().max(120).optional(),
    fileName: z.string().trim().max(255).optional(),
    language: z.string().trim().max(20).optional(),
    tags: Tags.optional(),
  })
  .refine((body) => (body.content === undefined) !== (body.contentBase64 === undefined), {
    message: "give either content or contentBase64",
    path: ["content"],
  })
  .meta({ id: "CreateArtifactBody" });

export const NewVersionBodySchema = z
  .object({
    ...Content,
    title: z.string().trim().min(1).max(200).optional(),
    note: z.string().trim().max(200).optional(),
  })
  .refine((body) => (body.content === undefined) !== (body.contentBase64 === undefined), {
    message: "give either content or contentBase64",
    path: ["content"],
  })
  .meta({ id: "NewArtifactVersionBody" });

export const UpdateArtifactBodySchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    tags: Tags.optional(),
    pinned: z.boolean().optional(),
  })
  .meta({ id: "UpdateArtifactBody" });

export const RestoreVersionBodySchema = z
  .object({ version: z.number().int().positive() })
  .meta({ id: "RestoreArtifactVersionBody" });

export const BulkBodySchema = z
  .discriminatedUnion("action", [
    z.object({ action: z.literal("trash"), ids: z.array(z.uuid()).min(1).max(200) }),
    z.object({ action: z.literal("restore"), ids: z.array(z.uuid()).min(1).max(200) }),
    z.object({ action: z.literal("purge"), ids: z.array(z.uuid()).min(1).max(200) }),
    z.object({ action: z.literal("pin"), ids: z.array(z.uuid()).min(1).max(200) }),
    z.object({ action: z.literal("unpin"), ids: z.array(z.uuid()).min(1).max(200) }),
    z.object({
      action: z.literal("tag"),
      ids: z.array(z.uuid()).min(1).max(200),
      add: Tags.default([]),
      remove: Tags.default([]),
    }),
  ])
  .meta({ id: "BulkArtifactsBody" });

const flag = z.enum(["true", "false"]).transform((value) => value === "true");

export const ListQuerySchema = z.object({
  /** a piece of the title or of the text */
  q: z.string().trim().max(200).optional(),
  kind: ArtifactKindSchema.optional(),
  source: ArtifactSourceSchema.optional(),
  moduleId: z.string().max(60).optional(),
  conversationId: z.uuid().optional(),
  tag: z.string().max(40).optional(),
  pinned: flag.optional(),
  /** true lists the trash instead of the library */
  trashed: flag.default(false),
  /** changed since this instant, ISO 8601 */
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  sort: z.enum(["updated", "title", "size"]).default("updated"),
  limit: z.coerce.number().int().min(1).max(100).default(48),
  offset: z.coerce.number().int().min(0).default(0),
});

export const OriginsQuerySchema = z.object({ trashed: flag.default(false) });

export const ArtifactOriginsSchema = z
  .object({
    /** slugs of the modules that put something here */
    modules: z.array(z.string()),
    /** the conversations something came from, newest first; a job's workspace is not one of them */
    chats: z.array(
      z.object({ id: z.uuid(), kind: z.enum(["main", "chat"]), title: z.string().nullable() }),
    ),
  })
  .meta({ id: "ArtifactOrigins" });

export const ArchiveQuerySchema = z.object({
  /** comma-separated ids */
  ids: z
    .string()
    .transform((value) => value.split(",").filter((id) => id !== ""))
    .pipe(z.array(z.uuid()).min(1).max(200)),
});

export const VersionQuerySchema = z.object({
  version: z.coerce.number().int().positive().optional(),
});

export const ExportQuerySchema = VersionQuerySchema.extend({ format: ExportFormatSchema });

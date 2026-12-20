import { AUDIT_RETENTION_BOUNDS } from "@mosaic/core";
import { z } from "zod";

const SourceSchema = z.enum([
  "web",
  "miniapp",
  "telegram",
  "agent",
  "automation",
  "module",
  "mcp",
  "api",
  "system",
]);

const ChangeSchema = z.object({
  field: z.string(),
  from: z.unknown().optional(),
  to: z.unknown().optional(),
  secret: z.boolean().optional(),
});

export const EntrySchema = z
  .object({
    id: z.uuid(),
    action: z.string(),
    category: z.string(),
    source: z.string(),
    actor: z.string(),
    moduleId: z.string().nullable(),
    resourceType: z.string().nullable(),
    resourceId: z.string().nullable(),
    resourceName: z.string().nullable(),
    changes: z.array(ChangeSchema),
    details: z.unknown().optional(),
    result: z.enum(["success", "failed"]),
    error: z.string().nullable(),
    ip: z.string().nullable(),
    agentRunId: z.uuid().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "AuditEntry" });

export const FilterSchema = z.object({
  category: z.string().max(60).optional(),
  source: SourceSchema.optional(),
  moduleId: z.string().max(60).optional(),
  result: z.enum(["success", "failed"]).optional(),
  q: z.string().max(100).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  /** "system" also covers module automations */
  performer: z.enum(["owner", "agent", "system"]).optional(),
});

export const ListQuerySchema = FilterSchema.extend({
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const ListSchema = z
  .object({
    entries: z.array(EntrySchema),
    /** pass it back as `cursor` for the next page; null on the last one */
    nextCursor: z.uuid().nullable(),
    categories: z.array(z.string()),
    /** entries that match the other filters, by who did them */
    performers: z.object({
      all: z.number().int(),
      owner: z.number().int(),
      agent: z.number().int(),
      system: z.number().int(),
    }),
    /** everything the log holds, whatever the filters */
    total: z.number().int(),
  })
  .meta({ id: "AuditList" });

export const ExportBodySchema = FilterSchema.extend({ format: z.enum(["csv", "json"]) }).meta({
  id: "AuditExportRequest",
});

export const ExportSchema = z
  .object({ filename: z.string(), contentType: z.string(), content: z.string() })
  .meta({ id: "AuditExport" });

export const ACTORS = {
  owner: ["owner"],
  agent: ["agent"],
  system: ["system", "module", "administrator"],
} as const;

const RetentionDays = z
  .number()
  .int()
  .min(AUDIT_RETENTION_BOUNDS.min)
  .max(AUDIT_RETENTION_BOUNDS.max);

export const StorageSchema = z
  .object({
    retentionDays: z.number().int(),
    /** what the server is set to; in force while the owner has not chosen */
    defaultDays: z.number().int(),
    chosen: z.boolean(),
    entries: z.number().int(),
    oldestAt: z.date().nullable(),
  })
  .meta({ id: "AuditStorage" });

export const StorageBodySchema = z
  .object({ retentionDays: RetentionDays.nullable() })
  .meta({ id: "AuditStorageUpdate" });

export const ChangesSchema = z.array(ChangeSchema);

const AdminEntrySchema = z
  .object({
    id: z.uuid(),
    adminName: z.string().nullable(),
    action: z.string(),
    category: z.string(),
    /** the account the step was about; null for the hub itself */
    targetUserId: z.uuid().nullable(),
    targetName: z.string().nullable(),
    resourceType: z.string().nullable(),
    resourceName: z.string().nullable(),
    changes: z.array(ChangeSchema),
    result: z.enum(["success", "failed"]),
    error: z.string().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "AdminAuditEntry" });

export const AdminListQuerySchema = z.object({
  /** only the steps taken on one account */
  accountId: z.uuid().optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const AdminListSchema = z
  .object({
    entries: z.array(AdminEntrySchema),
    nextCursor: z.uuid().nullable(),
  })
  .meta({ id: "AdminAuditList" });

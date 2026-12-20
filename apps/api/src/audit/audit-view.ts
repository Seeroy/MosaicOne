import { z } from "zod";
import { EntrySchema, ChangesSchema } from "./audit.schemas.ts";
import type { AuditLog } from "@mosaic/db";

export const toView = (row: AuditLog): z.output<typeof EntrySchema> => ({
  id: row.id,
  action: row.action,
  category: row.category,
  source: row.source,
  actor: row.actor,
  moduleId: row.moduleId,
  resourceType: row.resourceType,
  resourceId: row.resourceId,
  resourceName: row.resourceName,
  changes: ChangesSchema.catch([]).parse(row.changes),
  ...(row.details !== null && { details: row.details }),
  result: row.result === "failed" ? "failed" : "success",
  error: row.error,
  ip: row.ip,
  agentRunId: row.agentRunId,
  createdAt: row.createdAt,
});

export const csvCell = (value: unknown): string => {
  const text =
    value === null || value === undefined
      ? ""
      : typeof value === "string"
        ? value
        : JSON.stringify(value);
  // a cell that starts like a formula would run in a spreadsheet
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

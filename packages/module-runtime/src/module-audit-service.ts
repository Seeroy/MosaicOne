import { type Database, recordAudit, redact, runAsSystem } from "@mosaic/core";
import type { CoreServices } from "./gateway-services.ts";

export function moduleAuditService(prisma: Database): CoreServices["audit"] {
  return {
    access: (module, entry) =>
      runAsSystem(() =>
        recordAudit(prisma, {
          userId: entry.userId,
          action: `module.${module.slug}.${entry.action}`,
          category: "module",
          source: "module",
          actor: "module",
          moduleId: module.id,
          resourceType: entry.resourceType,
          resourceId: entry.resourceId,
          resourceName: entry.resourceName,
          ...(entry.details && { details: entry.details }),
          result: entry.error === undefined ? "success" : "failed",
          error: entry.error === undefined ? undefined : redact(entry.error),
        }),
      ),
    note: (slug, moduleId, entry) =>
      runAsSystem(() =>
        recordAudit(prisma, {
          userId: entry.userId,
          action: `module.${slug}.${entry.action}`,
          category: "module",
          source: "module",
          actor: "module",
          moduleId,
          ...(entry.details && { details: entry.details }),
          result: "success",
        }),
      ),
  };
}

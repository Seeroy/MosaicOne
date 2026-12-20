import { type Database, recordAdminAudit, recordAudit } from "@mosaic/core";
import type { InstalledResult, RequestInfo } from "./install-request-rows.ts";

export async function auditInstallRequest(prisma: Database, row: RequestInfo): Promise<void> {
  const actor = row.source === "agent" ? "agent" : "system";
  await recordAudit(prisma, {
    userId: row.userId,
    action: "module.install-request",
    category: "module",
    source: actor,
    actor,
    resourceType: "module_package",
    resourceName: row.moduleId,
    details: { requestId: row.id, from: row.source, version: row.version, sha256: row.sha256 },
    result: "success",
  });
  await recordAdminAudit(prisma, {
    adminId: row.userId,
    action: "module.install-request",
    category: "module",
    resourceType: "module_package",
    resourceName: row.moduleId,
    changes: [{ field: "version", to: row.version }],
    result: "success",
  });
}

/** an answer given in Telegram, written where a web answer would be: the account's log and the administrator's */
export async function auditTelegramAnswer(
  prisma: Database,
  userId: string,
  row: RequestInfo,
  action: string,
  result: "success" | "failed",
  installed?: InstalledResult,
  error?: string,
): Promise<void> {
  const resource = {
    resourceType: "module_package",
    resourceId: installed?.row.id,
    resourceName: installed?.row.slug ?? row.moduleId,
  };
  await recordAudit(prisma, {
    userId,
    action,
    category: "module",
    source: "telegram",
    actor: "owner",
    moduleId: installed?.row.slug,
    ...resource,
    details: {
      requestId: row.id,
      from: row.source,
      version: row.version,
      sha256: row.sha256,
      ...(installed && { migrations: installed.installed.appliedMigrations }),
    },
    result,
    error,
  });
  const admin = await prisma.user.findUnique({
    where: { id: userId },
    select: { displayName: true },
  });
  await recordAdminAudit(prisma, {
    adminId: userId,
    adminName: admin?.displayName ?? null,
    action,
    category: "module",
    ...resource,
    changes: [{ field: "version", to: row.version }],
    result,
    error,
  });
}

import type { Database } from "@mosaic/core";
import type { ModuleInstallState } from "@mosaic/db";
import type { ModulePackages } from "@mosaic/module-runtime";
import type { InstallOutcome } from "@mosaic/telegram";
import { z } from "zod";

export const LocalizedSchema = z.object({ ru: z.string(), en: z.string() });

export const REQUEST_FIELDS = {
  id: true,
  userId: true,
  source: true,
  draftName: true,
  moduleId: true,
  name: true,
  version: true,
  sha256: true,
  baseSha256: true,
  state: true,
  announcedAt: true,
  telegramMessageId: true,
  messageClosed: true,
  createdAt: true,
  expiresAt: true,
} as const;

type RequestRow = Awaited<ReturnType<Database["moduleInstallRequest"]["findFirstOrThrow"]>>;
export type RequestInfo = Omit<RequestRow, "archive" | "resolvedAt">;
export type InstalledResult = Awaited<ReturnType<ModulePackages["install"]>>;

export function outcomeOf(state: ModuleInstallState): InstallOutcome | null {
  switch (state) {
    case "pending":
      return null;
    case "approved":
    case "declined":
    case "expired":
    case "failed":
    case "superseded":
    case "withdrawn":
      return state;
    default:
      return state satisfies never;
  }
}

export function expireStale(prisma: Database): Promise<unknown> {
  const now = new Date();
  return prisma.moduleInstallRequest.updateMany({
    where: { state: "pending", expiresAt: { lte: now } },
    data: { state: "expired", archive: null, resolvedAt: now },
  });
}

import type { Database } from "@mosaic/core";
import { Redis } from "ioredis";
import { z } from "zod";
import { InstallError } from "./install-error.ts";
import { readOrRefuse } from "./installer.ts";

/** api sends the question to the administrator's Telegram when a request appears here */
export const INSTALL_REQUESTS_CHANNEL = "mosaic:module-install-requests";

/** a day: long enough to get to the web or the phone, short enough not to install a stale build */
export const INSTALL_REQUEST_LIFETIME_MS = 24 * 60 * 60 * 1000;

export const InstallRequestNoticeSchema = z.object({ requestId: z.uuid() });

export interface InstallRequestInput {
  /** the administrator who has to answer */
  userId: string;
  source: "agent" | "cli";
  /** the studio draft a build of the agent came from */
  draftName?: string | undefined;
  archive: Uint8Array;
}

export interface CreatedInstallRequest {
  id: string;
  moduleId: string;
  version: string;
  expiresAt: Date;
}

type RequestStore = Pick<Database, "moduleInstallRequest" | "modulePackage" | "user">;

/** Keeps the file until the administrator answers; nothing of the package runs before that (ADR-0083) */
export async function createInstallRequest(
  prisma: RequestStore,
  input: InstallRequestInput,
): Promise<CreatedInstallRequest> {
  // a broken file is refused here, not after the administrator was bothered about it
  const { manifest, sha256 } = readOrRefuse(input.archive);
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { role: true, blockedAt: true },
  });
  if (user?.role !== "administrator" || user.blockedAt !== null) {
    throw new InstallError("not_found", "Only the administrator can be asked to install a module");
  }
  const installed = await prisma.modulePackage.findUnique({
    where: { moduleId: manifest.id },
    select: { sha256: true },
  });
  const now = new Date();
  // the newest build of a module is the one to answer about
  await prisma.moduleInstallRequest.updateMany({
    where: { userId: input.userId, moduleId: manifest.id, state: "pending" },
    data: { state: "superseded", archive: null, resolvedAt: now },
  });
  const expiresAt = new Date(now.getTime() + INSTALL_REQUEST_LIFETIME_MS);
  const row = await prisma.moduleInstallRequest.create({
    data: {
      userId: input.userId,
      source: input.source,
      draftName: input.draftName ?? null,
      moduleId: manifest.id,
      name: manifest.name,
      version: manifest.version,
      sha256,
      baseSha256: installed?.sha256 ?? null,
      // a copy on a plain ArrayBuffer, which is what Prisma stores
      archive: new Uint8Array(input.archive),
      expiresAt,
    },
    select: { id: true },
  });
  return { id: row.id, moduleId: manifest.id, version: manifest.version, expiresAt };
}

/** The asker takes a request back while it still waits; false when it was answered already */
export async function withdrawInstallRequest(
  prisma: RequestStore,
  userId: string,
  requestId: string,
): Promise<boolean> {
  const { count } = await prisma.moduleInstallRequest.updateMany({
    where: { id: requestId, userId, state: "pending" },
    data: { state: "withdrawn", archive: null, resolvedAt: new Date() },
  });
  return count > 0;
}

/** Tells api that a request waits, so it can ask in Telegram */
export async function publishInstallRequest(redisUrl: string, requestId: string): Promise<void> {
  const redis = new Redis(redisUrl);
  try {
    await redis.publish(
      INSTALL_REQUESTS_CHANNEL,
      JSON.stringify({ requestId } satisfies z.input<typeof InstallRequestNoticeSchema>),
    );
  } finally {
    redis.disconnect();
  }
}

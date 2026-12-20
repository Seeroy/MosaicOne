import { type Database, runAsSystem } from "@mosaic/core";
import { dropObjects, removeForGood } from "./objects.ts";
import { LIBRARY } from "./rows.ts";
import type { ArtifactStorage } from "./storage.ts";
import { COLLAPSE_AFTER_DAYS, KEPT_VERSIONS, TRASH_DAYS } from "./types.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

async function purgeExpired(
  prisma: Database,
  storage: ArtifactStorage,
  now: Date,
): Promise<number> {
  const expired = await prisma.artifact.findMany({
    where: { deletedAt: { lt: new Date(now.getTime() - TRASH_DAYS * DAY_MS) }, ...LIBRARY },
    select: { id: true },
  });
  return removeForGood(
    prisma,
    storage,
    expired.map((row) => row.id),
  );
}

async function collapseVersions(
  prisma: Database,
  storage: ArtifactStorage,
  now: Date,
): Promise<number> {
  const crowded = await prisma.artifactVersion.groupBy({
    by: ["artifactId"],
    having: { artifactId: { _count: { gt: KEPT_VERSIONS } } },
  });
  let collapsed = 0;
  for (const { artifactId } of crowded) {
    const artifact = await prisma.artifact.findUnique({ where: { id: artifactId } });
    // the history of memory is never thinned: a replaced fact must stay recoverable
    if (!artifact || artifact.pinned || artifact.memoryPath !== null) continue;
    const old = await prisma.artifactVersion.findMany({
      where: {
        artifactId,
        n: { lte: artifact.currentN - KEPT_VERSIONS },
        createdAt: { lt: new Date(now.getTime() - COLLAPSE_AFTER_DAYS * DAY_MS) },
      },
    });
    await dropObjects(
      storage,
      old.map((version) => version.storageKey),
    );
    await prisma.artifactVersion.deleteMany({
      where: { id: { in: old.map((version) => version.id) } },
    });
    collapsed += old.length;
  }
  return collapsed;
}

/** daily cleanup of the trash and of old versions of unpinned artifacts, across all owners (ADR-0016) */
export function sweepArtifacts(
  prisma: Database,
  storage: ArtifactStorage,
  now: Date,
): Promise<{ purged: number; collapsed: number }> {
  return runAsSystem(async () => ({
    purged: await purgeExpired(prisma, storage, now),
    collapsed: await collapseVersions(prisma, storage, now),
  }));
}

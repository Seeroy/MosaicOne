import type { ArtifactStorage } from "@mosaic/artifacts";
import { type Database, redact, runAsSystem, runAsUser } from "@mosaic/core";
import { buildArchive } from "./export-archive.ts";
import type { ArchiveSources } from "./export-files.ts";

/** How long a built archive can be downloaded */
export const EXPORT_LIFETIME_MS = 24 * 60 * 60 * 1000;
// a build still marked as running after this long belongs to a process that died
const STALE_AFTER_MS = 60 * 60 * 1000;

export const exportKey = (userId: string, id: string): string => `exports/${userId}/${id}.zip`;

const TEXTS = {
  ru: {
    ready: "Экспорт готов",
    readyBody: "Скачать архив можно в течение 24 часов в разделе настроек «Данные»",
    failed: "Экспорт не удался",
    failedBody: "Подробности в журнале. Запустите экспорт ещё раз.",
  },
  en: {
    ready: "The export is ready",
    readyBody: "It can be downloaded for 24 hours in the Data settings",
    failed: "The export failed",
    failedBody: "See the log, then start the export again",
  },
} as const;

export interface ExportPorts extends ArchiveSources {
  storage: ArtifactStorage;
}

/** Removes the files whose day is over */
export async function expireExports(ports: ExportPorts, now: Date = new Date()): Promise<number> {
  return runAsSystem(async () => {
    const due = await ports.prisma.dataExport.findMany({
      where: { status: "ready", expiresAt: { lte: now } },
    });
    for (const row of due) {
      await ports.storage.delete(exportKey(row.userId, row.id));
      await ports.prisma.dataExport.update({ where: { id: row.id }, data: { status: "expired" } });
    }
    await ports.prisma.dataExport.updateMany({
      where: { status: "running", startedAt: { lte: new Date(now.getTime() - STALE_AFTER_MS) } },
      data: { status: "failed", error: "the process that built it stopped" },
    });
    return due.length;
  });
}

async function tell(prisma: Database, userId: string, ok: boolean): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { language: true } });
  const texts = user?.language === "en" ? TEXTS.en : TEXTS.ru;
  await prisma.notification.create({
    data: {
      userId,
      source: "core",
      title: ok ? texts.ready : texts.failed,
      body: ok ? texts.readyBody : texts.failedBody,
    },
  });
}

/** the row is the queue and the claim is a conditional update, so two workers never build one archive */
export async function runNextExport(
  ports: ExportPorts,
  now: () => Date = () => new Date(),
): Promise<{ id: string; error?: string } | null> {
  const next = await runAsSystem(async () => {
    const row = await ports.prisma.dataExport.findFirst({
      where: { status: "queued" },
      orderBy: { createdAt: "asc" },
    });
    if (!row) return null;
    const claimed = await ports.prisma.dataExport.updateMany({
      where: { id: row.id, status: "queued" },
      data: { status: "running", startedAt: now() },
    });
    return claimed.count === 1 ? row : null;
  });
  if (!next) return null;
  const { id, userId } = next;
  try {
    const bytes = await runAsUser(userId, { type: "system" }, () => buildArchive(ports));
    await ports.storage.put(exportKey(userId, id), bytes, "application/zip");
    const readyAt = now();
    await runAsSystem(async () => {
      await ports.prisma.dataExport.update({
        where: { id },
        data: {
          status: "ready",
          bytes: bytes.byteLength,
          readyAt,
          expiresAt: new Date(readyAt.getTime() + EXPORT_LIFETIME_MS),
        },
      });
      await tell(ports.prisma, userId, true);
    });
    return { id };
  } catch (caught: unknown) {
    const error = redact(caught instanceof Error ? caught.message : String(caught)).slice(0, 2000);
    await runAsSystem(async () => {
      await ports.prisma.dataExport.update({ where: { id }, data: { status: "failed", error } });
      await tell(ports.prisma, userId, false);
    });
    return { id, error };
  }
}

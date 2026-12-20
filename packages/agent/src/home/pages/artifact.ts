import type { Database, Transaction } from "@mosaic/core";

export interface PageSource {
  title: string;
  versionId: string;
  version: number;
  html: string;
}

/** null for non HTML, foreign or trashed artifacts */
export async function findPage(
  prisma: Database | Transaction,
  artifactId: string,
): Promise<PageSource | null> {
  const row = await prisma.artifact.findFirst({
    where: { id: artifactId, kind: "html", memoryPath: null, deletedAt: null },
    select: { title: true, currentVersionId: true },
  });
  if (!row?.currentVersionId) return null;
  const version = await prisma.artifactVersion.findFirst({
    where: { id: row.currentVersionId, artifactId },
  });
  if (!version || version.textContent === null) return null;
  return { title: row.title, versionId: version.id, version: version.n, html: version.textContent };
}

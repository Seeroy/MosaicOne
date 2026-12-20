import { createHash } from "node:crypto";
import type { Database, Transaction } from "@mosaic/core";
import type { Artifact, ArtifactVersion } from "@mosaic/db";
import { textOf } from "./rows.ts";
import type { ArtifactStorage } from "./storage.ts";

const sha256Of = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

export interface VersionInput {
  row: Artifact;
  n: number;
  bytes: Uint8Array;
  mime: string;
  createdBy: string;
  note?: string | undefined;
  /** keys put into the store so far, to drop them if the transaction fails */
  stored: string[];
}

export async function writeVersion(
  tx: Transaction,
  storage: ArtifactStorage,
  input: VersionInput,
): Promise<{ version: ArtifactVersion; text: string | null }> {
  const { row, n, bytes, mime, stored } = input;
  const sha = sha256Of(bytes);
  const storageKey = `${row.userId}/${row.id}/${n}-${sha.slice(0, 12)}`;
  await storage.put(storageKey, bytes, mime);
  stored.push(storageKey);
  const text = textOf(bytes, mime);
  const version = await tx.artifactVersion.create({
    data: {
      userId: row.userId,
      artifactId: row.id,
      n,
      storageKey,
      size: bytes.byteLength,
      sha256: sha,
      textContent: text,
      createdBy: input.createdBy,
      note: input.note ?? "",
    },
  });
  return { version, text };
}

export async function dropObjects(
  storage: ArtifactStorage,
  keys: readonly string[],
): Promise<void> {
  await Promise.all(keys.map((key) => storage.delete(key).catch(() => undefined)));
}

export async function removeForGood(
  prisma: Database,
  storage: ArtifactStorage,
  ids: readonly string[],
): Promise<number> {
  if (ids.length === 0) return 0;
  const versions = await prisma.artifactVersion.findMany({
    where: { artifactId: { in: [...ids] } },
    select: { storageKey: true },
  });
  await dropObjects(
    storage,
    versions.map((version) => version.storageKey),
  );
  const result = await prisma.artifact.deleteMany({ where: { id: { in: [...ids] } } });
  return result.count;
}

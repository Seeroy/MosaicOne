import { AppError, CommonErrors, type Database, withStorageRoom } from "@mosaic/core";
import { z } from "zod";
import { AgentErrors } from "../../errors.ts";
import { loadHome } from "../store.ts";
import { findPage } from "./artifact.ts";
import { digestOf } from "./definition.ts";
import { accessOf } from "./grant.ts";
import { PAGE_LIMITS } from "./limits.ts";

type Json = z.output<ReturnType<typeof z.json>>;

/** pages with data access get their own scope, so unapproved versions cannot read what approved ones saved */
export async function pageScope(
  prisma: Database,
  side: readonly string[],
  artifactId: string,
  versionId: string | undefined,
): Promise<string> {
  const source = await findPage(prisma, artifactId);
  if (!source) throw new AppError(CommonErrors.NOT_FOUND);
  if (versionId === undefined) return "";
  const widget = (await loadHome(prisma, side)).pages.find(
    (item) => item.artifactId === artifactId,
  );
  const grant = await prisma.pageGrant.findFirst({ where: { artifactId } });
  if (
    !widget ||
    versionId !== source.versionId ||
    accessOf(widget, source.versionId, grant) !== "granted"
  )
    throw new AppError(AgentErrors.PAGE_ACCESS_OUTDATED);
  return digestOf(widget.sources);
}

const parse = (text: string): Json => z.json().catch(null).parse(JSON.parse(text));

export async function readPageState(
  prisma: Database,
  artifactId: string,
  scope: string,
): Promise<Record<string, Json>> {
  const rows = await prisma.pageState.findMany({
    where: { artifactId, scope },
    orderBy: { key: "asc" },
  });
  return Object.fromEntries(rows.map((row) => [row.key, parse(row.value)]));
}

const bytesOf = (text: string): number => new TextEncoder().encode(text).byteLength;

export async function writePageState(
  prisma: Database,
  userId: string,
  artifactId: string,
  scope: string,
  key: string,
  value: Json,
): Promise<void> {
  const text = JSON.stringify(value);
  if (bytesOf(text) > PAGE_LIMITS.valueBytes) throw new AppError(AgentErrors.PAGE_STORAGE_FULL);
  const bytes = bytesOf(key) + bytesOf(text);
  const before = await prisma.pageState.findFirst({
    where: { artifactId, scope, key },
    select: { bytes: true },
  });
  const grows = bytes - (before?.bytes ?? 0);
  await withStorageRoom(prisma, { userId, bytes: grows }, () =>
    putPageState(prisma, { userId, artifactId, scope, key }, text, bytes),
  );
}

async function putPageState(
  prisma: Database,
  row: { userId: string; artifactId: string; scope: string; key: string },
  text: string,
  bytes: number,
): Promise<void> {
  const { userId, artifactId, scope, key } = row;
  await prisma.$transaction(async (tx) => {
    // the quota is a sum over rows, two writes at once must not both fit into the last of it
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${artifactId}, 54))`;
    const others = await tx.pageState.aggregate({
      where: { artifactId, scope, key: { not: key } },
      _count: { _all: true },
      _sum: { bytes: true },
    });
    if (
      others._count._all >= PAGE_LIMITS.keys ||
      (others._sum.bytes ?? 0) + bytes > PAGE_LIMITS.storageBytes
    )
      throw new AppError(AgentErrors.PAGE_STORAGE_FULL);
    await tx.pageState.upsert({
      where: { artifactId_scope_key: { artifactId, scope, key } },
      create: { userId, artifactId, scope, key, value: text, bytes },
      update: { value: text, bytes },
    });
  });
}

export async function removePageState(
  prisma: Database,
  artifactId: string,
  scope: string,
  key: string,
): Promise<void> {
  await prisma.pageState.deleteMany({ where: { artifactId, scope, key } });
}

/** Everything the page kept, in every scope; only the owner asks for this */
export async function clearPageState(prisma: Database, artifactId: string): Promise<number> {
  return (await prisma.pageState.deleteMany({ where: { artifactId } })).count;
}

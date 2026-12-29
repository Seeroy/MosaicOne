import { type Database, RequestContext } from "@mosaic/core";
import type { Prisma } from "@mosaic/db";
import { LIBRARY } from "./rows.ts";
import type { ArtifactFilters, ArtifactOrigins } from "./types.ts";

export async function leftOut(
  prisma: Database,
  origins: ArtifactOrigins,
): Promise<Prisma.ArtifactWhereInput[]> {
  const { modules, chats, jobs } = origins;
  const where: Prisma.ArtifactWhereInput[] = [];
  if (modules.length > 0) {
    where.push({ OR: [{ moduleId: null }, { moduleId: { notIn: [...modules] } }] });
  }
  if (jobs) where.push({ jobRunId: null });
  if (!chats && !jobs) return where;
  if (chats && jobs) return [...where, { conversationId: null }];
  // the talks of jobs are few, the chats may be many, so the list is always of the former
  const talks = await prisma.conversation.findMany({
    where: { userId: RequestContext.userId(), kind: "job" },
    select: { id: true },
  });
  const ids = talks.map((talk) => talk.id);
  const kept = chats ? { in: ids } : { notIn: ids };
  return [...where, { OR: [{ conversationId: null }, { conversationId: kept }] }];
}

export function whereOf(filters: ArtifactFilters): Prisma.ArtifactWhereInput {
  const q = filters.q?.trim() ?? "";
  return {
    ...LIBRARY,
    deletedAt: filters.trashed === true ? { not: null } : null,
    ...(filters.id !== undefined && { id: filters.id }),
    ...(filters.kind !== undefined && { kind: filters.kind }),
    ...(filters.source !== undefined && { source: filters.source }),
    ...(filters.moduleId !== undefined && { moduleId: filters.moduleId }),
    ...(filters.conversationId !== undefined && { conversationId: filters.conversationId }),
    ...(filters.projectId !== undefined && {
      projects: { some: { projectId: filters.projectId } },
    }),
    ...(filters.tag !== undefined && { tags: { has: filters.tag } }),
    ...(filters.pinned !== undefined && { pinned: filters.pinned }),
    ...((filters.from !== undefined || filters.to !== undefined) && {
      updatedAt: {
        ...(filters.from !== undefined && { gte: filters.from }),
        ...(filters.to !== undefined && { lte: filters.to }),
      },
    }),
    ...((filters.createdFrom !== undefined || filters.createdTo !== undefined) && {
      createdAt: {
        ...(filters.createdFrom !== undefined && { gte: filters.createdFrom }),
        ...(filters.createdTo !== undefined && { lt: filters.createdTo }),
      },
    }),
    ...(q !== "" && { searchText: { contains: q, mode: "insensitive" } }),
  };
}

import type { Database } from "@mosaic/core";
import type { Prisma } from "@mosaic/db";
import { leftOut, whereOf } from "./filters.ts";
import { artifactView, LIBRARY, snippetAround } from "./rows.ts";
import type { ArtifactFilters, ArtifactPage, ArtifactSort } from "./types.ts";

export interface Paging {
  limit: number;
  offset: number;
  sort?: ArtifactSort | undefined;
}

export async function listArtifacts(
  prisma: Database,
  filters: ArtifactFilters,
  paging: Paging,
): Promise<ArtifactPage> {
  const where = {
    ...whereOf(filters),
    ...(filters.without && { AND: await leftOut(prisma, filters.without) }),
  };
  const order: Prisma.ArtifactOrderByWithRelationInput[] =
    paging.sort === "title"
      ? [{ title: "asc" }]
      : paging.sort === "size"
        ? [{ size: "desc" }]
        : [{ updatedAt: "desc" }];
  // pinned first, but only in the library: the trash is a plain list
  const ordered = filters.trashed === true ? order : [{ pinned: "desc" as const }, ...order];
  const query = filters.q?.trim() ?? "";
  const page = {
    where,
    orderBy: [...ordered, { id: "desc" as const }],
    take: paging.limit,
    skip: paging.offset,
  };
  // the searchable text is big and only a search needs it, for the snippet
  const [rows, total] = await Promise.all([
    query === ""
      ? prisma.artifact
          .findMany({ ...page, omit: { searchText: true } })
          .then((found) => found.map((row) => ({ ...row, searchText: "" })))
      : prisma.artifact.findMany(page),
    prisma.artifact.count({ where }),
  ]);
  return {
    items: rows.map((row) => ({
      ...artifactView(row),
      snippet: query === "" ? null : snippetAround(row.searchText, query),
    })),
    total,
  };
}

export async function originsOf(
  prisma: Database,
  trashed: boolean,
): Promise<{ modules: string[]; conversationIds: string[] }> {
  const where = { ...LIBRARY, deletedAt: trashed ? { not: null } : null };
  const [modules, conversations] = await Promise.all([
    prisma.artifact.groupBy({ by: ["moduleId"], where, orderBy: { moduleId: "asc" } }),
    prisma.artifact.groupBy({
      by: ["conversationId"],
      where,
      orderBy: { conversationId: "desc" },
    }),
  ]);
  return {
    modules: modules.flatMap((row) => (row.moduleId === null ? [] : [row.moduleId])),
    conversationIds: conversations.flatMap((row) =>
      row.conversationId === null ? [] : [row.conversationId],
    ),
  };
}

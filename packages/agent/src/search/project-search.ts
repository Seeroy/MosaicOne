import type { Database } from "@mosaic/core";
import type { CoreSearchProvider } from "./hub-search.ts";
import { snippetAround } from "./snippet.ts";

/** Projects of chats by their name and instruction; their chats and files are found as chats and artifacts */
export function projectSearch(prisma: Database): CoreSearchProvider {
  return {
    source: "projects",
    title: { ru: "Проекты", en: "Projects" },
    async search({ userId, query, limit }) {
      const contains = { contains: query, mode: "insensitive" } as const;
      const projects = await prisma.project.findMany({
        where: { userId, deletedAt: null, OR: [{ title: contains }, { instruction: contains }] },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      return projects.map((project) => ({
        id: project.id,
        title: project.title,
        snippet: snippetAround(project.instruction, query),
        path: `/projects/${project.id}`,
        ref: { type: "chat.project", id: project.id },
      }));
    },
  };
}

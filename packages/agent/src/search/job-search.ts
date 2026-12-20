import type { Database } from "@mosaic/core";
import type { CoreSearchProvider } from "./hub-search.ts";
import { snippetAround } from "./snippet.ts";

/** Jobs by what the owner called them and asked of them; what the runs delivered is found among the messages */
export function jobSearch(prisma: Database): CoreSearchProvider {
  return {
    source: "jobs",
    title: { ru: "Задания", en: "Jobs" },
    async search({ userId, query, limit }) {
      const contains = { contains: query, mode: "insensitive" } as const;
      const jobs = await prisma.job.findMany({
        where: {
          userId,
          OR: [{ title: contains }, { instruction: contains }, { adjustments: contains }],
        },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
      return jobs.map((job) => ({
        id: job.id,
        title: job.title,
        snippet: snippetAround(`${job.instruction}\n${job.adjustments}`, query),
        path: `/settings/jobs/${job.id}`,
        ref: { type: "job", id: job.id },
      }));
    },
  };
}

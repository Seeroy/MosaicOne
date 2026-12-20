import { z } from "zod";
import { type CoreTool, defineCoreTool } from "./core-tools.ts";
import type { HubSearch } from "./search/hub-search.ts";

/** one search over modules and core, read only so jobs may call it */
export function createSearchTools(source: HubSearch): CoreTool[] {
  const search = defineCoreTool({
    name: "search",
    label: { ru: "Поиск по хабу", en: "Search the hub" },
    description:
      "Search the owner's data at once: what modules index (notes, tasks, reminders and so on), chat messages, projects of chats, artifacts, calendar events, memory files and jobs. Matches the words as written, not by meaning. Returns hits grouped by provider with id, title, snippet and the screen path: link a hit in the answer as [title](path). Read or change a hit with the tools of its owner: the module's tools, artifact_read with the id, memory_read with the path, the calendar tools with the event id, jobs_list for jobs.",
    kind: "read",
    input: z.object({
      query: z.string().trim().min(1).max(200),
      limit: z.number().int().min(1).max(20).default(8).describe("Hits per provider"),
    }),
    run: async ({ query, limit }, context) => ({
      groups: await source.search({ ...context, query, limit }),
    }),
  });
  return [search];
}

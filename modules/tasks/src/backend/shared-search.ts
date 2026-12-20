import type { SearchProvider } from "@mosaic/sdk";
import type { SharedLists } from "./shared-lists.ts";

/** open tasks of lists shared with the user, each marked with its owner */
export const sharedSearch = (shared: SharedLists): SearchProvider => ({
  id: "shared",
  title: "Shared tasks",
  search: async ({ userId, query, limit }) =>
    (await shared.matching(userId, query, limit)).map(({ task, list }) => ({
      id: task.id,
      title: task.title,
      snippet: `${list.owner} · ${list.name}`,
      path: `/m/tasks/shared/${list.id}`,
    })),
});

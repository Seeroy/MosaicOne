import type { SearchProvider } from "@mosaic/sdk";
import type { ItemsStore } from "./items-store.ts";

/** What the search of the hub finds in the package: the palette, `/api/search` and the agent's `search` tool */
export function itemSearch(store: ItemsStore): SearchProvider {
  return {
    id: "items",
    title: "Template",
    search: async ({ userId, query, limit }) =>
      (await store.find(userId, query, limit)).map((item) => ({
        id: item.id,
        title: item.title,
        path: `/m/template/${item.id}`,
      })),
  };
}

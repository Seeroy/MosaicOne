import { MemoryFolder } from "@mosaic/artifacts";
import type { Database } from "@mosaic/core";
import type { CoreSearchProvider } from "./hub-search.ts";

/** The memory files by path and text; the id of a hit is the path `memory_read` takes */
export function memorySearch(prisma: Database): CoreSearchProvider {
  const memory = new MemoryFolder(prisma);
  return {
    source: "memory",
    title: { ru: "Память", en: "Memory" },
    async search({ query, limit }) {
      const files = await memory.search(query);
      return files.slice(0, limit).map((file) => ({
        id: file.path,
        title: file.path,
        snippet: file.snippet,
        path: `/memory?file=${encodeURIComponent(file.path)}`,
        ref: { type: "memory.file", id: file.path },
      }));
    },
  };
}

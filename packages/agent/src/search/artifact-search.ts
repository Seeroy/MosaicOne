import type { ArtifactService } from "@mosaic/artifacts";
import { hiddenOrigins } from "../ask/sections.ts";
import type { CoreSearchProvider } from "./hub-search.ts";

/** The library by title and text; the trash and the memory files are not part of it */
export function artifactSearch(artifacts: Pick<ArtifactService, "list">): CoreSearchProvider {
  return {
    source: "artifacts",
    title: { ru: "Артефакты", en: "Artifacts" },
    async search({ query, limit, hidden }) {
      const filters = { q: query, ...(hidden && { without: hiddenOrigins(hidden) }) };
      const { items } = await artifacts.list(filters, { limit, offset: 0 });
      return items.map((item) => ({
        id: item.id,
        title: item.title,
        ...(item.snippet !== null && { snippet: item.snippet }),
        path: `/artifacts?open=${item.id}`,
        ref: { type: "artifact", id: item.id },
      }));
    },
  };
}

import type { CatalogModule } from "@mosaic/api-client";

export type CatalogItem = Pick<CatalogModule, "moduleId" | "slug" | "needs" | "installedVersion">;

/** The picked modules and whatever they do not work without, what is needed first */
export function withNeeds<Item extends CatalogItem>(
  picked: readonly Item[],
  catalog: readonly Item[],
): Item[] {
  const found = new Set<Item>();
  const seen = new Set<string>();
  const add = (item: Item): void => {
    if (seen.has(item.moduleId)) return;
    seen.add(item.moduleId);
    for (const id of item.needs) {
      const needed = catalog.find((other) => other.moduleId === id);
      // an installed one that is too old is said by the install window itself
      if (needed?.installedVersion === null) add(needed);
    }
    found.add(item);
  };
  for (const item of picked) add(item);
  return [...found];
}

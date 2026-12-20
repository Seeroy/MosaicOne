import type { PaletteItem } from "./palette-item.ts";

/** Every typed word is somewhere in the label or in the other names of the item */
export function matchesItem(item: Pick<PaletteItem, "label" | "words">, query: string): boolean {
  const text = `${item.label} ${item.words ?? ""}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** Items named as typed stand before the ones found by their other names */
export function namedFirst<Item extends Pick<PaletteItem, "label">>(
  items: readonly Item[],
  query: string,
): Item[] {
  const rank = (item: Item): number =>
    Number(!item.label.toLowerCase().includes(query.trim().toLowerCase()));
  return items.toSorted((one, other) => rank(one) - rank(other));
}

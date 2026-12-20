import type { GridItem } from "./calendar-items";

/** How far back something undone is still brought up */
export const OVERDUE_DAYS = 60;

/** Oldest first */
export function overdueOn(items: readonly GridItem[], today: string): GridItem[] {
  return items
    .filter(
      (item) =>
        item.source.kind === "layer" &&
        item.source.item.done === false &&
        item.end <= `${today}T00:00`,
    )
    .toSorted((a, b) => a.start.localeCompare(b.start));
}

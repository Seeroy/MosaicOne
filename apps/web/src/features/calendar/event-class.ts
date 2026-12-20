import { cn } from "@mosaic/ui/lib/utils";
import { type GridItem, HATCH, isDone, isHatched } from "./calendar-items.ts";

export function eventClass(item: GridItem, past: boolean): string {
  return cn(
    "text-foreground border-l-[3px] border-l-(--c) text-left outline-none",
    "focus-visible:ring-ring focus-visible:ring-2",
    // module items differ from events by rounder corners and a dashed border
    item.source.kind === "layer" ? "rounded-control border-l-dashed" : "rounded-small",
    // free events and spent time are hatched, they block nothing ahead
    isHatched(item)
      ? HATCH
      : item.source.kind === "layer"
        ? "bg-[color-mix(in_oklab,var(--c)_10%,var(--surface-solid))]"
        : "bg-[color-mix(in_oklab,var(--c)_18%,var(--surface-solid))]",
    isDone(item) && "line-through opacity-70",
    past && "opacity-55",
  );
}

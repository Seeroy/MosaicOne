"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { LayerTick } from "./LayerTick";
import type { GridItem } from "./calendar-items";
import { QuickButton } from "./QuickButton";
import { keep } from "./keep-press.ts";

export function BlockControls({ item, short }: { item: GridItem; short: boolean }) {
  if (item.source.kind !== "layer") return null;
  return (
    <span className="pointer-events-none absolute inset-0">
      <span
        role="presentation"
        onPointerDown={keep}
        onClick={keep}
        className={cn(
          "pointer-events-auto absolute top-0.5 left-1.5 flex",
          short && "top-0 [&_button]:size-4",
        )}
      >
        <LayerTick item={item} />
      </span>
      {!short && <QuickButton layer={item.source.layer} item={item.source.item} />}
    </span>
  );
}

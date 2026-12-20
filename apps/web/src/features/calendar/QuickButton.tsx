"use client";

import type { CalendarLayer, CalendarLayerItem } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Play } from "@phosphor-icons/react";
import { keep } from "./keep-press.ts";
import { useLayerAction } from "./LayerItemActions";

export function QuickButton({ layer, item }: { layer: CalendarLayer; item: CalendarLayerItem }) {
  const { press, busy } = useLayerAction(layer, () => undefined);
  const [first] = item.actions ?? [];
  if (!first) return null;
  return (
    <Button
      size="icon-sm"
      variant="secondary"
      className="pointer-events-auto absolute right-0.5 bottom-0.5 size-6 rounded-full opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:hidden"
      disabled={busy}
      aria-label={`${first.label}: ${item.title}`}
      onPointerDown={keep}
      onClick={(event) => {
        keep(event);
        void press(first);
      }}
    >
      <Play weight="fill" />
    </Button>
  );
}

import type { BadgeNode } from "@mosaic/renderer";
import { cn } from "@mosaic/ui/lib/utils";
import { TONE_FILL, TONE_TEXT } from "./tone.ts";

export function Badge({ node }: { node: BadgeNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap",
        TONE_FILL[node.tone],
        TONE_TEXT[node.tone],
      )}
    >
      {node.text}
    </span>
  );
}

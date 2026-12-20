import type { ScreenNode } from "@mosaic/renderer";
import { Card } from "@mosaic/ui/components/ui/card";
import { cn } from "@mosaic/ui/lib/utils";
import type { ScreenParts } from "./screen-parts.ts";
import { TONE_TEXT } from "./tone.ts";

export function ScreenBoard({
  node,
  parts,
}: {
  node: Extract<ScreenNode, { type: "board" }>;
  parts: ScreenParts;
}) {
  return (
    <div className="flex snap-x gap-3 overflow-x-auto pb-1">
      {node.columns.map((column) => (
        <section
          key={column.id}
          aria-label={column.title}
          className="bg-surface-warm border-border rounded-card flex min-w-64 flex-1 snap-start flex-col gap-2 border p-2"
        >
          <header className="flex items-center gap-2 px-1.5 pt-1">
            <h3
              className={cn(
                "flex-1 text-[13px] font-semibold",
                column.tone && TONE_TEXT[column.tone],
              )}
            >
              {column.title}
            </h3>
            <span className="text-meta font-mono text-[11px] tabular-nums">
              {column.items.length}
            </span>
          </header>
          {column.items.map((item, index) => (
            // rows have no id in the schema, their order is the identity
            // oxlint-disable-next-line react/no-array-index-key
            <Card key={index} className="rounded-control p-3">
              {parts.node(item)}
            </Card>
          ))}
        </section>
      ))}
    </div>
  );
}

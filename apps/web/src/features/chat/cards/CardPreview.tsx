"use client";

import { ViewBlock } from "../ViewBlock";
import type { PreviewView } from "../events.ts";

/** What a waiting write would do, under its title */
export function CardPreview({ preview }: { preview: PreviewView | null }) {
  if (preview?.kind === "summary")
    return <p className="text-[15px] leading-relaxed break-words">{preview.text}</p>;
  if (preview?.kind === "view") return <ViewBlock node={preview.node} toolCallId={null} />;
  if (preview?.kind !== "properties") return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {preview.rows.map((row) => (
        <div key={row.label} className="contents">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0 break-words">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

"use client";

import { Card } from "@mosaic/ui/components/ui/card";
import { cn } from "@mosaic/ui/lib/utils";
import { ArrowRight } from "@phosphor-icons/react";
import Link from "next/link";
import type { BoardWidget } from "./useBoardWidgets";

export function WidgetCard({ widget, fixed }: { widget: BoardWidget; fixed: boolean }) {
  if (widget.frame === "bare") {
    return (
      <section
        aria-label={widget.title}
        // a bare widget fills the tile and scrolls once the height is set
        className={cn(
          // a module component sits one level deeper, inside the area of its package
          "flex grow flex-col *:grow [&>[data-mosaic-package]>*]:grow",
          fixed && "min-h-0 overflow-y-auto",
        )}
      >
        {widget.render(false)}
      </section>
    );
  }
  return (
    <Card className="min-w-0 grow gap-3 rounded-[28px] p-4 sm:p-5">
      <div className="flex min-h-8 items-center gap-2">
        <widget.icon
          weight="duotone"
          className="text-accent-text size-5 shrink-0"
          aria-hidden="true"
        />
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{widget.title}</h2>
        {widget.more && (
          <Link
            href={widget.more.href}
            className="text-accent-text focus-visible:ring-ring rounded-small flex shrink-0 items-center gap-1 text-[13px] outline-none focus-visible:ring-2"
          >
            {widget.more.label}
            <ArrowRight weight="bold" className="size-3" aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className={cn("min-w-0", fixed && "min-h-0 flex-1 overflow-y-auto")}>
        {widget.render(false)}
      </div>
    </Card>
  );
}

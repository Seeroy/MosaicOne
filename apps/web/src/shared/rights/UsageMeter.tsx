"use client";

import { Progress } from "@mosaic/ui/components/ui/progress";
import type { Icon } from "@phosphor-icons/react";

/** how much of a limit is used; a full one says so in words, not by its colour alone */
export function UsageMeter({
  icon: Glyph,
  title,
  amount,
  used,
  limit,
  note,
}: {
  icon: Icon;
  title: string;
  /** the used and the allowed, already worded */
  amount: string;
  used: number;
  limit: number;
  note?: string | undefined;
}) {
  const full = used >= limit;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium">
          <Glyph weight="duotone" className="text-accent-text size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{title}</span>
        </span>
        <span className="font-mono text-xs tabular-nums">{amount}</span>
      </div>
      <Progress
        meter
        value={used}
        max={Math.max(limit, 1)}
        label={`${title}: ${amount}`}
        {...(full && { indicatorClassName: "bg-destructive" })}
      />
      {note !== undefined && (
        <p className={full ? "text-destructive text-xs" : "text-meta text-xs"}>{note}</p>
      )}
    </div>
  );
}

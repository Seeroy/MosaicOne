"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { diffLines } from "./diff.ts";

export function DiffView({
  before,
  after,
  beforeLabel,
  afterLabel,
}: {
  before: string;
  after: string;
  beforeLabel: string;
  afterLabel: string;
}) {
  const t = useTranslations("artifacts.panel");
  const rows = useMemo(() => diffLines(before, after), [before, after]);
  if (rows.every((row) => row.type === "same")) {
    return <p className="text-muted-foreground p-5 text-sm">{t("emptyDiff")}</p>;
  }
  return (
    <div className="grid min-h-0 grid-cols-2 overflow-auto font-mono text-[13px] leading-relaxed">
      <p className="bg-surface-solid text-meta border-border sticky top-0 border-b px-3 py-1.5 text-[11px]">
        {beforeLabel}
      </p>
      <p className="bg-surface-solid text-meta border-border sticky top-0 border-b border-l px-3 py-1.5 text-[11px]">
        {afterLabel}
      </p>
      {rows.map((row, index) => (
        <div key={index} className="contents">
          <div
            className={cn(
              "min-h-6 px-3 py-0.5 break-words whitespace-pre-wrap",
              row.type === "del" &&
                "bg-[color-mix(in_oklab,var(--danger)_15%,transparent)] line-through decoration-1",
            )}
          >
            {row.left}
          </div>
          <div
            className={cn(
              "border-border min-h-6 border-l px-3 py-0.5 break-words whitespace-pre-wrap",
              row.type === "add" && "bg-[color-mix(in_oklab,var(--success)_15%,transparent)]",
            )}
          >
            {row.right}
          </div>
        </div>
      ))}
    </div>
  );
}

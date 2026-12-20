import type { UiNode } from "@mosaic/renderer";
import { cn } from "@mosaic/ui/lib/utils";
import { useContext } from "react";
import { Sparkline } from "./charts.tsx";
import { OptionsContext } from "./options.ts";
import { TONE_TEXT } from "./tone.ts";

export function StatTile({ node }: { node: Extract<UiNode, { type: "stat" }> }) {
  const { locale } = useContext(OptionsContext);
  return (
    <div className="bg-surface-warm rounded-control flex items-end justify-between gap-3 p-3.5">
      <div className="min-w-0">
        <p className="text-muted-foreground text-xs">{node.label}</p>
        <p className="text-[26px] leading-tight font-semibold tracking-tight tabular-nums">
          {node.value}
        </p>
        {node.trend && (
          <p className={cn("text-xs font-medium", TONE_TEXT[node.trend.tone])}>{node.trend.text}</p>
        )}
      </div>
      {node.spark && node.spark.length > 1 && (
        <Sparkline values={node.spark} tone={node.trend?.tone ?? "acc"} locale={locale} />
      )}
    </div>
  );
}

import type { UiNode } from "@mosaic/renderer";
import { Progress } from "@mosaic/ui/components/ui/progress";

export function MeterBar({ node }: { node: Extract<UiNode, { type: "meter" }> }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-muted-foreground">{node.label}</span>
        <span className="font-mono tabular-nums">
          {node.value} / {node.max}
        </span>
      </div>
      <Progress
        meter
        value={node.value}
        max={node.max > 0 ? node.max : 1}
        label={node.label ?? undefined}
        className="h-2"
        indicatorClassName="bg-chart"
      />
    </div>
  );
}

"use client";

import type { UiNode } from "@mosaic/renderer";
import { useContext } from "react";
import { Sparkline } from "./charts.tsx";
import { OptionsContext } from "./options.ts";
import { SeriesChart } from "./series-chart.tsx";

export function ChartFigure({ node }: { node: Extract<UiNode, { type: "chart" }> }) {
  const { locale = "ru" } = useContext(OptionsContext);
  return (
    <figure className="flex flex-col gap-1">
      {node.label && (
        <figcaption className="text-muted-foreground text-xs">{node.label}</figcaption>
      )}
      {node.kind === "sparkline" ? (
        <Sparkline values={node.values} label={node.label} locale={locale} />
      ) : (
        <SeriesChart
          kind={node.kind}
          values={node.values}
          labels={node.labels}
          label={node.label}
          unit={node.unit}
          locale={locale}
        />
      )}
    </figure>
  );
}

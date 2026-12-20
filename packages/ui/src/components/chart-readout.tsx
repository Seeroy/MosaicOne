"use client";

import { ChartBubble } from "@mosaic/ui/components/chart-bubble";
import { type ChartKeys, type ChartPick, useChartPointer } from "@mosaic/ui/lib/useChartPointer";
import { cn } from "@mosaic/ui/lib/utils";
import { type ReactNode, useCallback, useEffect, useEffectEvent, useRef } from "react";

export interface ChartMark {
  /** the element of the chart that stands for it carries the same `data-mark` */
  key: string;
  /** what the mark says, to the eye and to a screen reader */
  said: string;
  /** a richer face for the bubble, `said` when left out */
  details?: ReactNode;
}

/** Values on hover, focus and tap: elements carry `data-mark={key}`, a `data-anchor` inside says where the bubble stands */
export function ChartReadout({
  marks,
  label,
  pick = "column",
  keys = "surface",
  scrub = true,
  listed = keys === "surface",
  bubble = true,
  onActive,
  className,
  children,
}: {
  marks: readonly ChartMark[];
  /** the name of the chart, heard when it takes the focus */
  label: string;
  pick?: ChartPick;
  keys?: ChartKeys;
  /** off for a chart that scrolls sideways: a finger dragging over it must scroll */
  scrub?: boolean;
  /** every value as a list for screen readers, off when the chart has a table of its own */
  listed?: boolean;
  /** off when the chart writes the picked value itself, see `onActive` */
  bubble?: boolean;
  onActive?: ((key: string | null) => void) | undefined;
  className?: string | undefined;
  children: ReactNode | ((active: string | null) => ReactNode);
}) {
  const surface = useRef<HTMLElement | null>(null);
  // stable: a new callback would leave the ref empty while the bubble measures
  const attach = useCallback((node: HTMLElement | null) => {
    surface.current = node;
  }, []);
  const { active, spoken, handlers } = useChartPointer({
    surface,
    pick,
    keys,
    scrub,
    order: marks.map((mark) => mark.key),
  });
  const shown = marks.find((mark) => mark.key === active);
  const tell = useEffectEvent((key: string | null) => onActive?.(key));
  useEffect(() => tell(active), [active]);
  // a link may not hold blocks
  const Area = keys === "passive" ? "span" : "div";
  return (
    <Area
      ref={attach}
      data-slot="chart-readout"
      {...(keys === "surface" && { role: "group", "aria-label": label, tabIndex: 0 })}
      {...handlers}
      className={cn(
        "relative block",
        scrub && "touch-pan-y",
        keys === "surface" &&
          "focus-visible:ring-ring rounded-small outline-none focus-visible:ring-2",
        className,
      )}
    >
      {typeof children === "function" ? children(active) : children}
      {bubble && shown && (
        <ChartBubble surface={surface} mark={shown.key}>
          {shown.details ?? shown.said}
        </ChartBubble>
      )}
      {keys === "surface" && (
        <span aria-live="polite" className="sr-only">
          {spoken ? shown?.said : ""}
        </span>
      )}
      {listed && keys !== "passive" && (
        <ul className="sr-only">
          {marks.map((mark) => (
            <li key={mark.key}>{mark.said}</li>
          ))}
        </ul>
      )}
    </Area>
  );
}

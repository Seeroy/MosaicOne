"use client";

import { bubblePlace } from "@mosaic/ui/lib/chart-pick";
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";

/** The value of the mark being looked at, drawn over it inside the chart: nothing is portalled or animated */
export function ChartBubble({
  surface,
  mark,
  children,
}: {
  surface: RefObject<HTMLElement | null>;
  mark: string;
  children: ReactNode;
}) {
  const bubble = useRef<HTMLSpanElement>(null);
  // measured after every render: the marks may still be growing or have new figures
  useLayoutEffect(() => {
    const area = surface.current;
    const box = bubble.current;
    const found = area?.querySelector(`[data-mark="${CSS.escape(mark)}"]`);
    if (!area || !box || !found) return;
    const anchor = found.querySelector("[data-anchor]") ?? found;
    const { left, top } = bubblePlace(
      area.getBoundingClientRect(),
      anchor.getBoundingClientRect(),
      { width: box.offsetWidth, height: box.offsetHeight },
      document.documentElement.clientWidth,
    );
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
  });
  return (
    <span
      ref={bubble}
      aria-hidden="true"
      data-slot="chart-bubble"
      className="bg-surface-solid text-foreground border-border-strong rounded-small pointer-events-none absolute z-20 block w-max max-w-64 border px-2.5 py-1.5 text-left font-sans text-xs font-normal normal-case shadow-md"
    >
      {children}
    </span>
  );
}

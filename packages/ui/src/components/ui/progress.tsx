"use client";

import { Progress as ProgressPrimitive } from "@animate-ui/react/primitives/base-ui/progress";
import { cn } from "@mosaic/ui/lib/utils";
import type { ReactNode } from "react";

/** without a `label` hidden from screen readers, null `value` means unknown end, spans fit in buttons */
export function Progress({
  value,
  max = 100,
  label,
  meter = false,
  className,
  trackClassName,
  indicatorClassName,
  indicatorColor,
  children,
}: {
  value: number | null;
  max?: number;
  label?: string | undefined;
  /** a level of something, such as a budget, rather than the way to an end */
  meter?: boolean;
  className?: string;
  trackClassName?: string;
  indicatorClassName?: string;
  /** for a tone the classes cannot name */
  indicatorColor?: string;
  /** marks drawn over the track */
  children?: ReactNode;
}) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={value === null ? null : Math.min(Math.max(value, 0), max)}
      max={max}
      render={<span />}
      {...(meter && { role: "meter" })}
      {...(label === undefined ? { "aria-hidden": true } : { "aria-label": label })}
      className={cn("relative block h-1.5", className)}
    >
      <ProgressPrimitive.Track
        render={<span />}
        className={cn("bg-track block h-full overflow-hidden rounded-full", trackClassName)}
      >
        <ProgressPrimitive.Indicator
          render={<span />}
          style={indicatorColor === undefined ? {} : { background: indicatorColor }}
          className={cn(
            "bg-primary block h-full rounded-full",
            value === null && "w-1/3 motion-safe:animate-pulse",
            indicatorClassName,
          )}
        />
      </ProgressPrimitive.Track>
      {children}
    </ProgressPrimitive.Root>
  );
}

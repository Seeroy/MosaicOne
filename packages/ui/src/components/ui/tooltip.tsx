"use client";

import { Tooltip as TooltipPrimitive } from "@animate-ui/react/primitives/base-ui/tooltip";
import { usePackageScope } from "@mosaic/ui/lib/package-scope";
import { cn } from "@mosaic/ui/lib/utils";
import type { ReactElement, ReactNode } from "react";

export const TooltipProvider = TooltipPrimitive.Provider;

/** A short hint on hover and focus; `children` is the one element that receives the trigger props */
export function Tooltip({
  content,
  children,
  side = "top",
  className,
}: {
  content: ReactNode;
  children: ReactElement;
  side?: "top" | "bottom" | "left" | "right";
  className?: string;
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger render={children} />
      <TooltipPrimitive.Portal {...usePackageScope()}>
        <TooltipPrimitive.Positioner side={side} sideOffset={6} className="z-50">
          <TooltipPrimitive.Popup
            data-slot="tooltip"
            className={cn(
              "bg-surface-solid text-foreground border-border rounded-small max-w-64 border px-2.5 py-1.5 text-xs shadow-md",
              "origin-(--transform-origin)",
              className,
            )}
          >
            {content}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

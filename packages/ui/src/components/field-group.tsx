import { cn } from "@mosaic/ui/lib/utils";
import type { ReactNode } from "react";

/** a card of form fields, divided by hairlines */
export function FieldGroup({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "bg-surface-warm border-border divide-border rounded-card shrink-0 divide-y overflow-hidden border",
        className,
      )}
    >
      {children}
    </div>
  );
}

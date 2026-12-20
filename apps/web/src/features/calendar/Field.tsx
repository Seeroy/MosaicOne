"use client";

import { cn } from "@mosaic/ui/lib/utils";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

export function Field({
  icon: Glyph,
  label,
  htmlFor,
  children,
  className,
}: {
  icon: Icon;
  label: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-[20px_1fr] items-start gap-x-3 gap-y-1", className)}>
      <Glyph weight="duotone" className="text-meta mt-2 size-5" aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor={htmlFor} className="text-muted-foreground text-xs font-medium">
          {label}
        </label>
        {children}
      </div>
    </div>
  );
}

export const CONTROL =
  "border-input bg-surface-solid text-foreground focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full min-w-0 rounded-control border px-3 text-sm outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11";

"use client";

import { Input } from "@mosaic/ui/components/ui/input";
import { cn } from "@mosaic/ui/lib/utils";
import { MagnifyingGlass } from "@phosphor-icons/react";

/** The line a list is searched with */
export function SearchField({
  value,
  onChange,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  /** said to a screen reader and shown while the field is empty */
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("relative min-w-0 flex-1", className)}>
      <MagnifyingGlass
        weight="duotone"
        className="text-meta pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={label}
        aria-label={label}
        className="pl-9"
      />
    </div>
  );
}

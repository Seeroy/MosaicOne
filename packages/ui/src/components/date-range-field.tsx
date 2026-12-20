"use client";

import { Input } from "@mosaic/ui/components/ui/input";
import { useUiTexts } from "@mosaic/ui/components/ui-texts";
import { type DateRange, moveRange } from "@mosaic/ui/lib/date-range";
import { cn } from "@mosaic/ui/lib/utils";
import { useId } from "react";

const SIDES = ["from", "to"] as const;

/** Two dates under one name, either side may stay empty */
export function DateRangeField({
  label,
  value,
  onChange,
  disabled,
  className,
}: {
  label: string;
  value: DateRange;
  onChange: (value: DateRange) => void;
  disabled?: boolean;
  className?: string;
}) {
  const texts = useUiTexts();
  const id = useId();
  return (
    <fieldset disabled={disabled} className={cn("min-w-0", className)}>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {SIDES.map((side) => (
          <label key={side} htmlFor={`${id}-${side}`} className="flex min-w-0 flex-col gap-1">
            <span className="text-muted-foreground text-xs">{texts[side]}</span>
            <Input
              id={`${id}-${side}`}
              type="date"
              value={value[side]}
              onChange={(event) => onChange(moveRange(value, side, event.target.value))}
              className="font-mono"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

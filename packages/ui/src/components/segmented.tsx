"use client";

import { Toggle } from "@animate-ui/react/primitives/base-ui/toggle";
import { ToggleGroup } from "@animate-ui/react/primitives/base-ui/toggle-group";
import { useColorScheme } from "@mosaic/ui/lib/useColorScheme";
import { cn } from "@mosaic/ui/lib/utils";
import type { Icon } from "@phosphor-icons/react";

export interface SegmentedOption<Value extends string> {
  value: Value;
  label: string;
  /** required on purpose: every choice of a segment carries an icon (roadmap, design pass) */
  icon: Icon;
  disabled?: boolean;
}

/** one choice is always on, pressing it again changes nothing */
export function Segmented<Value extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: ReadonlyArray<SegmentedOption<Value>>;
  value: Value;
  onChange: (value: Value) => void;
  /** names the group for assistive technology */
  label: string;
  className?: string;
}) {
  const scheme = useColorScheme();
  return (
    <ToggleGroup<Value>
      // the sliding chip keeps the colour it read once, so a new light or dark look draws it again
      key={scheme}
      aria-label={label}
      value={[value]}
      onValueChange={(next) => {
        const chosen = next[0];
        if (chosen !== undefined) onChange(chosen);
      }}
      className={cn(
        // a scrolling box may be squeezed to nothing inside a tall column, such as a dialog, so it never shrinks
        "bg-surface-warm border-border rounded-control inline-flex w-fit max-w-full shrink-0 gap-0.5 overflow-x-auto border p-0.5",
        className,
      )}
    >
      {options.map(({ value: option, label: name, icon: IconComponent, disabled = false }) => (
        <Toggle<Value>
          key={option}
          value={option}
          disabled={disabled}
          className={cn(
            "text-muted-foreground hover:text-foreground inline-flex h-[2.125rem] shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] px-3 text-[13px] font-medium whitespace-nowrap transition-colors outline-none motion-reduce:transition-none pointer-coarse:h-[2.375rem]",
            "focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50",
            "data-pressed:bg-surface-solid data-pressed:text-foreground data-pressed:shadow-sm",
          )}
        >
          <IconComponent weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
          {name}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

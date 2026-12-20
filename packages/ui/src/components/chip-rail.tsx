"use client";

import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { cn } from "@mosaic/ui/lib/utils";
import type { Icon } from "@phosphor-icons/react";
import { useCallback } from "react";

export interface Chip<Value extends string> {
  value: Value;
  label: string;
  icon?: Icon | undefined;
}

/** one choice among many as a row of pills that scrolls sideways, the chosen one inverted */
export function ChipRail<Value extends string>({
  options,
  value,
  onChange,
  label,
  wrap = false,
  clearable = false,
  className,
}: {
  options: ReadonlyArray<Chip<Value>>;
  value: Value | null;
  onChange: (value: Value | null) => void;
  /** names the group for assistive technology */
  label: string;
  wrap?: boolean;
  /** pressing the chosen chip again takes the choice back */
  clearable?: boolean;
  className?: string;
}) {
  // stable: it runs once when the rail appears, so a choice made far along it is in sight
  const reveal = useCallback((rail: HTMLDivElement | null) => {
    const chosen = rail?.querySelector("[data-pressed]");
    if (!rail || !chosen) return;
    const past = chosen.getBoundingClientRect().right - rail.getBoundingClientRect().right;
    if (past > 0) rail.scrollLeft += past + 16;
  }, []);
  return (
    <ToggleGroup<Value>
      ref={reveal}
      aria-label={label}
      value={value === null ? [] : [value]}
      onValueChange={(next) => {
        const chosen = next[0];
        if (chosen !== undefined) onChange(chosen);
        else if (clearable) onChange(null);
      }}
      className={cn(
        "flex max-w-full min-w-0 shrink-0 gap-2 p-0.5",
        wrap ? "flex-wrap" : "overflow-x-auto [scrollbar-width:none]",
        className,
      )}
    >
      {options.map(({ value: option, label: name, icon: IconComponent }) => (
        <Toggle<Value>
          key={option}
          value={option}
          className="bg-surface-warm border-border hover:bg-track focus-visible:ring-ring data-pressed:bg-foreground data-pressed:text-background data-pressed:border-foreground inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap outline-none transition-[background-color,color,scale] focus-visible:ring-2 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 pointer-coarse:h-10"
        >
          {IconComponent && (
            <IconComponent weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
          )}
          {name}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

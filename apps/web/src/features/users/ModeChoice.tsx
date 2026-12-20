"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { Check, type Icon } from "@phosphor-icons/react";

export function ModeChoice({
  icon: Glyph,
  title,
  text,
  checked,
  disabled = false,
  onChoose,
}: {
  icon: Icon;
  title: string;
  text: string;
  checked: boolean;
  disabled?: boolean;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onChoose}
      className={cn(
        "rounded-card flex cursor-pointer flex-col gap-2 p-4 text-left shadow-sm ring-1 outline-none transition-shadow motion-reduce:transition-none",
        "bg-surface-solid focus-visible:ring-ring focus-visible:ring-2",
        checked ? "ring-accent-text ring-2" : "ring-border hover:shadow-md",
        disabled && "bg-surface-warm cursor-not-allowed shadow-none hover:shadow-none",
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "rounded-small grid size-9 place-items-center",
            disabled ? "bg-track text-meta" : "bg-accent-soft text-accent-text",
          )}
        >
          <Glyph weight="duotone" className="size-5" aria-hidden="true" />
        </span>
        {checked && <Check weight="bold" className="text-accent-text size-4" aria-hidden="true" />}
      </span>
      <span className="text-sm font-semibold">{title}</span>
      <span className="text-muted-foreground text-[13px]">{text}</span>
    </button>
  );
}

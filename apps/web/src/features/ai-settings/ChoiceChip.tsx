"use client";

import { ToggleChip } from "@mosaic/ui/components/ui/toggle";
import type { Icon } from "@phosphor-icons/react";

/** One of several things that are on or off in a row */
export function ChoiceChip({
  icon: IconComponent,
  label,
  hint,
  marked = false,
  pressed,
  disabled = false,
  onPress,
}: {
  icon: Icon;
  label: string;
  /** who decided it */
  hint?: string;
  /** a dot: the owner decided it, not the hub */
  marked?: boolean;
  pressed: boolean;
  disabled?: boolean;
  onPress: (pressed: boolean) => void;
}) {
  return (
    <ToggleChip
      className="h-8 px-3 text-[13px]"
      pressed={pressed}
      disabled={disabled}
      onPressedChange={onPress}
      title={hint}
    >
      <IconComponent weight="duotone" className="size-4" aria-hidden="true" />
      {label}
      {marked && (
        <>
          <span className="bg-primary size-1.5 rounded-full" aria-hidden="true" />
          <span className="sr-only">{hint}</span>
        </>
      )}
    </ToggleChip>
  );
}

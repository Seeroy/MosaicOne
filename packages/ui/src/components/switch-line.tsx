"use client";

import { Switch } from "@mosaic/ui/components/ui/switch";
import type { Icon } from "@phosphor-icons/react";
import { useId } from "react";

/** a yes or no of a `FieldGroup` or a `ListCard`: what it is, a line about it and the switch on the right */
export function SwitchLine({
  icon: IconComponent,
  title,
  note,
  checked,
  disabled = false,
  onChange,
}: {
  icon?: Icon;
  title: string;
  note?: string | undefined;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex min-h-14 cursor-pointer items-center gap-3.5 px-4 py-3">
      {IconComponent && (
        <IconComponent
          weight="duotone"
          className="text-accent-text size-5 shrink-0"
          aria-hidden="true"
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] leading-snug font-medium">{title}</span>
        {note !== undefined && (
          <span className="text-muted-foreground text-[13px] leading-snug">{note}</span>
        )}
      </span>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </label>
  );
}

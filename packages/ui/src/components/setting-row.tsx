"use client";

import { Switch } from "@mosaic/ui/components/ui/switch";
import { cn } from "@mosaic/ui/lib/utils";
import type { Icon } from "@phosphor-icons/react";
import { useId } from "react";

/** A setting that is on or off: icon tile, title, a line of explanation and the switch on the right */
export function SettingRow({
  icon: IconComponent,
  title,
  description,
  checked,
  onCheckedChange,
  disabled,
  className,
}: {
  icon: Icon;
  title: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const titleId = useId();
  const descriptionId = useId();
  return (
    <div
      className={cn(
        "bg-surface-solid border-border rounded-control flex items-center gap-3.5 border p-3.5 shadow-sm",
        className,
      )}
    >
      <span className="bg-accent-soft text-accent-text rounded-small grid size-10 shrink-0 place-items-center">
        <IconComponent weight="duotone" className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p id={titleId} className="text-[15px] leading-snug font-medium">
          {title}
        </p>
        {description && (
          <p id={descriptionId} className="text-muted-foreground mt-0.5 text-[13px] leading-snug">
            {description}
          </p>
        )}
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled ?? false}
        aria-labelledby={titleId}
        {...(description ? { "aria-describedby": descriptionId } : {})}
      />
    </div>
  );
}

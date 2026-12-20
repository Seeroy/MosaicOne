"use client";

import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { InstallWarning } from "./InstallWarning";

/** A warning with the yes it needs under it */
export function ConsentCheck({
  warning,
  label,
  checked,
  onChange,
}: {
  warning: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <InstallWarning text={warning}>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 pl-6 font-medium">
        <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)} />
        {label}
      </label>
    </InstallWarning>
  );
}

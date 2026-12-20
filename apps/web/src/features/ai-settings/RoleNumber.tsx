"use client";

import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { fitsRange } from "./role-form.ts";

/** A number of a role that is empty while the hub decides it */
export function RoleNumber({
  id,
  label,
  hint,
  range,
  value,
  onChange,
  onLeave,
}: {
  id: string;
  label: string;
  hint: string;
  range: { min: number; max: number };
  value: string;
  onChange: (typed: string) => void;
  onLeave: () => void;
}) {
  const t = useTranslations("aiSettings.roles");
  const wrong = !fitsRange(value, range);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        aria-invalid={wrong}
        aria-describedby={`${id}-hint`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onLeave}
        className="w-36 font-mono"
      />
      <p
        id={`${id}-hint`}
        className={cn("text-xs", wrong ? "text-danger" : "text-muted-foreground")}
      >
        {wrong ? t("outOfRange", range) : hint}
      </p>
    </div>
  );
}

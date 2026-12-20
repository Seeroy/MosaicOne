"use client";

import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import type { FieldState } from "@/shared/errors/useFieldErrors";

export function NumberField({
  id,
  label,
  value,
  onChange,
  field,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  field: FieldState;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="decimal"
        className="font-mono"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        {...field.control}
      />
      {field.error}
    </div>
  );
}

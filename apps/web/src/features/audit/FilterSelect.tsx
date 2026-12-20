"use client";

import { SelectField } from "@mosaic/ui/components/select-field";

export function FilterSelect<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: ReadonlyArray<{ value: V; label: string }>;
  onChange: (value: V) => void;
}) {
  return (
    <SelectField
      aria-label={label}
      className="min-w-40 flex-1"
      value={value}
      onValueChange={(next) => {
        const found = options.find((option) => option.value === next);
        if (found) onChange(found.value);
      }}
      options={[...options]}
    />
  );
}

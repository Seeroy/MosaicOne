"use client";

import { Input } from "@mosaic/ui/components/ui/input";
import { type ComponentProps, useState } from "react";

/** A field without a button: what is typed is saved once the field is left, what does not fit gives way to the stored value */
export function AutosaveInput({
  value,
  fits = () => true,
  onSave,
  ...props
}: Omit<ComponentProps<typeof Input>, "value" | "defaultValue" | "onChange" | "onBlur"> & {
  /** what is stored */
  value: string;
  fits?: (typed: string) => boolean;
  onSave: (typed: string) => void;
}) {
  // null: nothing typed since the last save
  const [typed, setTyped] = useState<string | null>(null);
  const wrong = typed !== null && !fits(typed);
  const leave = (): void => {
    setTyped(null);
    if (!wrong && typed !== null && typed !== value) onSave(typed);
  };
  return (
    <Input
      {...props}
      value={typed ?? value}
      aria-invalid={wrong}
      onChange={(event) => setTyped(event.target.value)}
      onBlur={leave}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

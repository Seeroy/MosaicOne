"use client";

import type { FieldValue } from "@mosaic/renderer";
import { CONTROL } from "@mosaic/ui/lib/control";
import { Input } from "@mosaic/ui/components/ui/input";
import { useState } from "react";

const splitTags = (text: string): string[] =>
  text
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");

// the text is kept as typed: splitting on every key would swallow the comma that starts the next tag
export function TagsInput({
  value,
  set,
  common,
}: {
  value: readonly string[];
  set: (value: FieldValue) => void;
  common: { id: string };
}) {
  const [typed, setTyped] = useState(value.join(", "));
  return (
    <Input
      {...common}
      value={typed}
      onChange={(event) => {
        setTyped(event.target.value);
        set(splitTags(event.target.value));
      }}
      className={CONTROL}
    />
  );
}

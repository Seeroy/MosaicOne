"use client";

import type { FieldValue, FormField } from "@mosaic/renderer";
import { SelectField } from "@mosaic/ui/components/select-field";
import { TagsInput } from "@mosaic/ui/components/tags-input";
import { Input } from "@mosaic/ui/components/ui/input";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import { CONTROL } from "@mosaic/ui/lib/control";

export function FieldControl({
  field,
  value,
  set,
  common,
}: {
  field: FormField;
  value: FieldValue | undefined;
  set: (value: FieldValue | undefined) => void;
  common: { id: string };
}) {
  const text = typeof value === "string" ? value : "";
  switch (field.kind) {
    case "boolean":
      return <Switch {...common} checked={value === true} onCheckedChange={(next) => set(next)} />;
    case "select":
      return (
        <SelectField
          aria-label={field.label}
          options={field.options ?? []}
          value={text === "" ? null : text}
          onValueChange={set}
          placeholder="—"
        />
      );
    case "textarea":
      return (
        <Textarea
          {...common}
          value={text}
          onChange={(event) => set(event.target.value)}
          className="bg-surface-solid border-border-strong rounded-control"
        />
      );
    case "number":
      return (
        <Input
          {...common}
          type="number"
          inputMode="decimal"
          step="any"
          value={typeof value === "number" ? value : ""}
          onChange={(event) => {
            const next = event.target.valueAsNumber;
            set(Number.isFinite(next) ? next : undefined);
          }}
          className={CONTROL}
        />
      );
    case "tags":
      return <TagsInput common={common} value={Array.isArray(value) ? value : []} set={set} />;
    case "text":
    case "date":
    case "time":
    case "datetime":
      return (
        <Input
          {...common}
          type={field.kind === "datetime" ? "datetime-local" : field.kind}
          value={text}
          onChange={(event) => set(event.target.value)}
          className={CONTROL}
        />
      );
    default:
      return field.kind satisfies never;
  }
}

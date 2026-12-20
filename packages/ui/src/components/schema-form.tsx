"use client";

import type { FieldValue, FormField } from "@mosaic/renderer";
import { FieldControl } from "@mosaic/ui/components/field-control";
import { FieldError } from "@mosaic/ui/components/field-error";
import { cn } from "@mosaic/ui/lib/utils";
import { useEffect, useId, useRef } from "react";

export type FieldValues = Readonly<Record<string, FieldValue | undefined>>;

export const valuesOf = (fields: readonly FormField[]): FieldValues =>
  Object.fromEntries(fields.map((field) => [field.name, field.value]));

/** controlled by the caller, shared by the `form` node and the draft editor */
export function SchemaFields({
  fields,
  values,
  onChange,
  errors = {},
}: {
  fields: readonly FormField[];
  values: FieldValues;
  onChange: (values: FieldValues) => void;
  /** what is wrong with a field, by its name */
  errors?: Readonly<Record<string, string>>;
}) {
  const prefix = useId();
  const list = useRef<HTMLDivElement>(null);
  // the caller builds a new object on every render, so the focus follows the names that are refused
  const refused = Object.keys(errors).toSorted().join("\n");
  useEffect(() => {
    if (refused !== "") list.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [refused]);
  return (
    <div ref={list} className="flex flex-col gap-3">
      {fields.map((field) => {
        const id = `${prefix}-${field.name}`;
        const error = errors[field.name];
        const described = error !== undefined || field.hint !== undefined;
        const common = {
          id,
          ...(described && { "aria-describedby": `${id}-hint` }),
          ...(error !== undefined && { "aria-invalid": true }),
          ...(field.required && { "aria-required": true }),
        };
        const set = (value: FieldValue | undefined): void =>
          onChange({ ...values, [field.name]: value });
        return (
          <div
            key={field.name}
            className={cn(
              "flex gap-1.5",
              field.kind === "boolean" ? "flex-row-reverse items-center justify-end" : "flex-col",
            )}
          >
            <label htmlFor={id} className="text-[13px] font-medium">
              {field.label}
              {field.required && (
                <span className="text-accent-text ml-0.5" aria-hidden="true">
                  *
                </span>
              )}
            </label>
            <FieldControl field={field} value={values[field.name]} set={set} common={common} />
            {error !== undefined && <FieldError id={`${id}-hint`}>{error}</FieldError>}
            {error === undefined && field.hint !== undefined && (
              <p id={`${id}-hint`} className="text-muted-foreground text-xs">
                {field.hint}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

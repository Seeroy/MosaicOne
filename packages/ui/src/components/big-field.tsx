"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { type HTMLAttributes, type ReactNode, useId } from "react";

const CONTROL =
  "placeholder:text-meta w-full min-w-0 flex-1 bg-transparent text-[17px] font-medium tabular-nums outline-none placeholder:font-normal disabled:opacity-50";

/** a field of a `FieldGroup`: a small name above a large value, its unit on the right */
export function BigField({
  label,
  value,
  onChange,
  type = "text",
  inputMode,
  unit,
  placeholder,
  error,
  hint,
  multiline = false,
  required = false,
  maxLength,
  max,
  autoFocus = false,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "date" | "datetime-local";
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  unit?: ReactNode;
  placeholder?: string | undefined;
  error?: string | undefined;
  hint?: string | undefined;
  multiline?: boolean;
  required?: boolean;
  maxLength?: number | undefined;
  max?: string | undefined;
  autoFocus?: boolean;
  className?: string;
}) {
  const id = useId();
  const note = error ?? hint;
  const shared = {
    id,
    value,
    placeholder,
    maxLength,
    autoFocus,
    "aria-required": required || undefined,
    "aria-invalid": error === undefined ? undefined : true,
    "aria-describedby": note === undefined ? undefined : `${id}-note`,
  };
  return (
    <div
      data-error={error === undefined ? undefined : ""}
      className={cn(
        "group/field focus-within:bg-track relative flex min-w-0 flex-col gap-1.5 px-4 py-3 transition-colors motion-reduce:transition-none",
        className,
      )}
    >
      <label
        htmlFor={id}
        className="text-muted-foreground group-focus-within/field:text-accent-text group-data-[error]/field:text-danger text-xs font-medium"
      >
        {label}
      </label>
      <div className="flex min-w-0 items-center gap-2">
        {multiline ? (
          <textarea
            {...shared}
            rows={2}
            className={cn(CONTROL, "field-sizing-content resize-none text-[15px] font-normal")}
            onChange={(event) => onChange(event.target.value)}
          />
        ) : (
          <input
            {...shared}
            type={type}
            inputMode={inputMode}
            max={max}
            autoComplete="off"
            className={CONTROL}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
        {unit !== undefined && (
          <span className="text-muted-foreground shrink-0 text-[15px]">{unit}</span>
        )}
      </div>
      {note !== undefined && (
        <p
          id={`${id}-note`}
          className={cn("text-xs", error === undefined ? "text-meta" : "text-danger")}
        >
          {note}
        </p>
      )}
    </div>
  );
}

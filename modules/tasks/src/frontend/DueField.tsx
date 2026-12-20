import { Button } from "@mosaic/ui/components/ui/button";
import { CalendarBlank, X } from "@phosphor-icons/react";
import type { Strings } from "./strings.ts";

export function DueField({
  value,
  t,
  onChange,
}: {
  value: string | null;
  t: Strings;
  onChange: (day: string | null) => void;
}) {
  return (
    <label className="border-border-strong bg-surface-solid rounded-control focus-within:border-ring flex h-10 items-center gap-2 border pr-1 pl-3 text-[14px] pointer-coarse:h-11">
      <CalendarBlank weight="duotone" className="text-accent-text size-4" aria-hidden="true" />
      <input
        type="date"
        aria-label={t.dueLabel}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
        className="bg-transparent outline-none"
      />
      {value !== null ? (
        <Button
          variant="ghost"
          size="icon-sm"
          className="pointer-coarse:size-9"
          aria-label={t.clearDate}
          onClick={() => onChange(null)}
        >
          <X />
        </Button>
      ) : (
        <span className="w-2" />
      )}
    </label>
  );
}

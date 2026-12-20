"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@mosaic/ui/components/ui/select";
import { cn } from "@mosaic/ui/lib/utils";
import type { Icon } from "@phosphor-icons/react";

export interface SelectFieldOption {
  value: string;
  label: string;
  icon?: Icon;
  /** a second, quieter part of the row in the list: a date, the module a choice came from */
  hint?: string;
  /** the heading the row stands under; rows of one group are written next to each other */
  group?: string;
}

function sectionsOf(
  options: readonly SelectFieldOption[],
): Array<{ group: string | undefined; options: SelectFieldOption[] }> {
  const sections: ReturnType<typeof sectionsOf> = [];
  for (const option of options) {
    const last = sections.at(-1);
    if (last && last.group === option.group) last.options.push(option);
    else sections.push({ group: option.group, options: [option] });
  }
  return sections;
}

const itemOf = ({ value, label, icon: OptionIcon, hint }: SelectFieldOption) => (
  <SelectItem key={value} value={value}>
    {OptionIcon && (
      <OptionIcon
        weight="duotone"
        className="text-accent-text size-4 shrink-0"
        aria-hidden="true"
      />
    )}
    {label}
    {hint && <span className="text-meta ml-1 text-xs">{hint}</span>}
  </SelectItem>
);

/** for two to four choices use `Segmented` instead */
export function SelectField({
  options,
  value,
  onValueChange,
  placeholder = "",
  icon,
  disabled,
  invalid,
  id,
  className,
  "aria-label": ariaLabel,
}: {
  options: readonly SelectFieldOption[];
  value: string | null;
  onValueChange: (value: string) => void;
  placeholder?: string;
  icon?: Icon | undefined;
  disabled?: boolean | undefined;
  invalid?: boolean | undefined;
  id?: string | undefined;
  className?: string | undefined;
  "aria-label"?: string | undefined;
}) {
  const IconComponent = options.find((option) => option.value === value)?.icon ?? icon;
  return (
    <Select
      items={options}
      value={value}
      disabled={disabled ?? false}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next);
      }}
    >
      <SelectTrigger
        {...(id ? { id } : {})}
        {...(ariaLabel ? { "aria-label": ariaLabel } : {})}
        {...(invalid ? { "aria-invalid": true } : {})}
        className={cn(
          // the same surface as a text field, also in the dark where the trigger has its own
          "bg-surface-solid dark:bg-surface-solid dark:hover:bg-surface-solid border-border-strong rounded-control w-full min-w-0 gap-2 px-3 text-[14px] data-[size=default]:h-10 pointer-coarse:data-[size=default]:h-11",
          className,
        )}
      >
        {IconComponent && (
          <IconComponent
            weight="duotone"
            className="text-accent-text size-4 shrink-0"
            aria-hidden="true"
          />
        )}
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {sectionsOf(options).map((section) =>
          section.group === undefined ? (
            section.options.map(itemOf)
          ) : (
            <SelectGroup key={section.group}>
              <SelectLabel>{section.group}</SelectLabel>
              {section.options.map(itemOf)}
            </SelectGroup>
          ),
        )}
      </SelectContent>
    </Select>
  );
}

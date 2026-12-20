"use client";

import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { useTranslations } from "next-intl";

export function ProviderOptionsFields({
  options,
  value,
  onChange,
}: {
  options: ReadonlyArray<{ key: string; label: string; hint: string }>;
  value: Record<string, boolean>;
  onChange: (value: Record<string, boolean>) => void;
}) {
  const t = useTranslations("aiSettings.providers");
  if (options.length === 0) return null;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{t("options")}</legend>
      {options.map((option) => (
        <label key={option.key} className="flex items-start gap-2.5 text-sm">
          <Checkbox
            checked={value[option.key] ?? false}
            onCheckedChange={(checked) => onChange({ ...value, [option.key]: checked === true })}
          />
          <span>
            {option.label}
            <span className="text-muted-foreground block text-xs">{option.hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

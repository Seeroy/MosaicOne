"use client";

import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { useTranslations } from "next-intl";

import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";
import type { FieldState } from "@/shared/errors/useFieldErrors";

export function PrivateAddressField({
  field,
  checked,
  onChange,
}: {
  field: FieldState;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const t = useTranslations("aiSettings.providers");
  // an address inside the network of the server is the administrator's to allow
  if (useIsAdministrator() !== true) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex items-start gap-2.5 text-sm">
        <Checkbox
          {...field.control}
          checked={checked}
          onCheckedChange={(next) => onChange(next === true)}
        />
        <span>
          {t("privateAddress")}
          <span className="text-muted-foreground block text-xs">{t("privateAddressHint")}</span>
        </span>
      </label>
      {field.error}
    </div>
  );
}

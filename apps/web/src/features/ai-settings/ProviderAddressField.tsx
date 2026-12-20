"use client";

import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { useTranslations } from "next-intl";

import type { FieldState } from "@/shared/errors/useFieldErrors";
import type { KindView } from "./kinds";

export function ProviderAddressField({
  id,
  kind,
  field,
  value,
  onChange,
}: {
  id: string;
  kind: KindView;
  field: FieldState;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("aiSettings.providers");
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{t("baseUrl")}</Label>
      <Input
        id={id}
        {...field.control}
        value={value}
        placeholder={kind.baseUrl ?? "https://api.example.com/v1"}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
      {field.error}
      <p id={`${id}-hint`} className="text-muted-foreground text-xs">
        {kind.privateAddress ? t("localUrlHint") : t("baseUrlHint")}
      </p>
    </div>
  );
}

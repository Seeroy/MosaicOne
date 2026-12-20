"use client";

import { Trash } from "@phosphor-icons/react";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button } from "@mosaic/ui/components/ui/button";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { FieldError } from "@mosaic/ui/components/field-error";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { useLanguage } from "@/shared/i18n/useLanguage";
import type { Draft } from "./settings-draft.ts";
import type { Field } from "./settings-draft.ts";

export function SettingsFieldRow({
  field,
  draft,
  invalid,
  onChange,
}: {
  field: Field;
  draft: Draft[string] | undefined;
  invalid: boolean;
  onChange: (value: Draft[string]) => void;
}) {
  const t = useTranslations("modules.settings");
  const locale = useLanguage();
  const id = useId();
  const errorId = `${id}-error`;
  const value = draft === undefined ? field.value : draft;
  const label = field.label[locale];
  const described = invalid ? { "aria-invalid": true, "aria-describedby": errorId } : {};

  const control = (() => {
    switch (field.type) {
      case "boolean":
        return (
          <Switch id={id} checked={value === true} onCheckedChange={(next) => onChange(next)} />
        );
      case "select":
        return (
          <SelectField
            aria-label={label}
            placeholder={t("choose")}
            value={typeof value === "string" ? value : null}
            onValueChange={onChange}
            options={field.options.map((option) => ({
              value: option.value,
              label: option.label[locale],
            }))}
          />
        );
      case "multiselect": {
        const chosen = Array.isArray(value) ? value : [];
        return (
          <div role="group" aria-label={label} className="flex flex-col gap-1.5">
            {field.options.map(({ value: option, label: words }) => (
              <div key={option} className="flex items-center gap-2">
                <Checkbox
                  id={`${id}-${option}`}
                  checked={chosen.includes(option)}
                  onCheckedChange={(checked) =>
                    onChange(
                      checked === true
                        ? [...chosen, option]
                        : chosen.filter((item) => item !== option),
                    )
                  }
                />
                <Label htmlFor={`${id}-${option}`}>{words[locale]}</Label>
              </div>
            ))}
          </div>
        );
      }
      case "secret":
        return (
          <div className="flex items-center gap-2">
            <Input
              id={id}
              type="password"
              autoComplete="off"
              className="font-mono"
              placeholder={field.set && draft !== null ? t("secretSet") : t("secretEmpty")}
              value={typeof draft === "string" ? draft : ""}
              onChange={(event) => onChange(event.target.value)}
              {...described}
            />
            {field.set && draft !== null && (
              <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
                <Trash weight="bold" aria-hidden="true" />
                {t("forget")}
              </Button>
            )}
          </div>
        );
      default:
        return (
          <Input
            id={id}
            type={field.type === "time" ? "time" : field.type === "number" ? "number" : "text"}
            className={field.type === "string" ? undefined : "font-mono"}
            value={typeof value === "string" || typeof value === "number" ? String(value) : ""}
            onChange={(event) => onChange(event.target.value)}
            {...described}
          />
        );
    }
  })();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {control}
      {invalid && <FieldError id={errorId}>{t(`invalid.${field.type}`)}</FieldError>}
    </div>
  );
}

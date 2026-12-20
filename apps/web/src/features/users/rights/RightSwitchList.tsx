"use client";

import type { AccountRights } from "@mosaic/api-client";
import { FieldGroup } from "@mosaic/ui/components/field-group";
import { SwitchLine } from "@mosaic/ui/components/switch-line";
import { useTranslations } from "next-intl";
import { RIGHT_SWITCHES } from "@/shared/rights/right-switches.ts";

export function RightSwitchList({
  value,
  onChange,
}: {
  value: AccountRights;
  onChange: (value: AccountRights) => void;
}) {
  const t = useTranslations("rights");
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">{t("fields.switches")}</legend>
      <FieldGroup>
        {RIGHT_SWITCHES.map(({ key }) => (
          <SwitchLine
            key={key}
            title={t(`switch.${key}.title`)}
            note={t(`switch.${key}.note`)}
            checked={value[key]}
            onChange={(on) => onChange({ ...value, [key]: on })}
          />
        ))}
      </FieldGroup>
    </fieldset>
  );
}

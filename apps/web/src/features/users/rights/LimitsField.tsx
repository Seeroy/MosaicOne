"use client";

import type { AccountLimits } from "@mosaic/api-client";
import { useTranslations } from "next-intl";
import { LIMIT_FIELDS } from "@/shared/rights/limit-fields.ts";
import { LimitInput } from "./LimitInput";

/** The ceilings of an account beside its shared keys */
export function LimitsField({
  value,
  onChange,
}: {
  value: AccountLimits;
  onChange: (value: AccountLimits) => void;
}) {
  const t = useTranslations("rights.limits");
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-semibold">{t("legend")}</legend>
      <p className="text-muted-foreground text-[13px]">{t("text")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {LIMIT_FIELDS.map(({ key, icon }) => (
          <LimitInput
            key={key}
            limit={key}
            icon={icon}
            value={value[key]}
            onChange={(next) => onChange({ ...value, [key]: next })}
          />
        ))}
      </div>
    </fieldset>
  );
}

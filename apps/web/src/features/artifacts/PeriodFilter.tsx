"use client";

import { SelectField } from "@mosaic/ui/components/select-field";
import { Input } from "@mosaic/ui/components/ui/input";
import { useTranslations } from "next-intl";
import { ANY_PERIOD, type PeriodChoice, spanFrom } from "./artifact-period.ts";

export function PeriodFilter({
  value,
  onChange,
}: {
  value: PeriodChoice;
  onChange: (value: PeriodChoice) => void;
}) {
  const t = useTranslations("artifacts");
  const choose = (kind: string): void => {
    if (kind === "day" || kind === "week" || kind === "month") onChange(spanFrom(kind, new Date()));
    else if (kind === "custom") onChange({ kind: "custom", from: "", to: "" });
    else onChange(ANY_PERIOD);
  };
  return (
    <>
      <SelectField
        aria-label={t("filters.period")}
        placeholder={t("filters.anyPeriod")}
        className="w-auto min-w-36"
        value={value.kind}
        onValueChange={choose}
        options={[
          { value: "any", label: t("filters.anyPeriod") },
          { value: "day", label: t("period.day") },
          { value: "week", label: t("period.week") },
          { value: "month", label: t("period.month") },
          { value: "custom", label: t("period.custom") },
        ]}
      />
      {value.kind === "custom" && (
        <span className="flex items-center gap-2">
          <Input
            type="date"
            aria-label={t("period.from")}
            className="w-auto font-mono"
            value={value.from}
            max={value.to || undefined}
            onChange={(event) => onChange({ ...value, from: event.target.value })}
          />
          <span aria-hidden="true">—</span>
          <Input
            type="date"
            aria-label={t("period.to")}
            className="w-auto font-mono"
            value={value.to}
            min={value.from || undefined}
            onChange={(event) => onChange({ ...value, to: event.target.value })}
          />
        </span>
      )}
    </>
  );
}

"use client";

import { schemas } from "@mosaic/api-client";
import type { AccountLimits } from "@mosaic/api-client";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import type { Icon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

export function LimitInput({
  limit,
  icon: Glyph,
  value,
  onChange,
}: {
  limit: keyof AccountLimits;
  icon: Icon;
  value: number;
  onChange: (value: number) => void;
}) {
  const t = useTranslations("rights.limits");
  const id = useId();
  // typed as text, so a field being emptied is not turned into a number under the hand
  const [text, setText] = useState(String(value));
  const bounds = schemas.zAccountLimits.shape[limit];
  const range = { min: bounds.minValue ?? 0, max: bounds.maxValue ?? Number.MAX_SAFE_INTEGER };

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="flex items-center gap-1.5">
        <Glyph weight="duotone" className="text-accent-text size-4 shrink-0" aria-hidden="true" />
        {t(`${limit}.title`)}
      </Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        {...range}
        className="font-mono"
        value={text}
        aria-invalid={!bounds.safeParse(value).success || text === ""}
        aria-describedby={`${id}-note`}
        onChange={(event) => {
          setText(event.target.value);
          onChange(event.target.value === "" ? Number.NaN : Number(event.target.value));
        }}
      />
      <p id={`${id}-note`} className="text-meta text-xs">
        {t("range", range)} {t(`${limit}.note`)}
      </p>
    </div>
  );
}

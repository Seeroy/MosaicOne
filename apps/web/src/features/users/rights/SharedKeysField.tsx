"use client";

import type { AccountRights } from "@mosaic/api-client";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { AddSharedModel } from "./AddSharedModel";
import { MAX_CAP_RUB } from "./rights-check.ts";
import { SharedModelRow } from "./SharedModelRow";
import { TokenCapInput } from "./TokenCapInput";

type Shared = AccountRights["shared"];

/** The keys of the administrator: which models, and the cap there is no way to leave out */
export function SharedKeysField({
  value,
  onChange,
}: {
  value: Shared;
  onChange: (value: Shared) => void;
}) {
  const t = useTranslations("rights.fields");
  const id = useId();
  // typed as text, so a field being emptied is not turned into a number under the hand
  const [cap, setCap] = useState(String(value.monthlyRub));
  const typeCap = (text: string): void => {
    setCap(text);
    onChange({ ...value, monthlyRub: Number(text) });
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-semibold">{t("shared")}</legend>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{t("cap")}</Label>
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          min={1}
          max={MAX_CAP_RUB}
          className="w-40 font-mono"
          value={cap}
          aria-invalid={!(value.monthlyRub > 0 && value.monthlyRub <= MAX_CAP_RUB)}
          onChange={(event) => typeCap(event.target.value)}
        />
        <p className="text-muted-foreground text-xs">{t("capNote")}</p>
      </div>
      <TokenCapInput
        value={value.monthlyTokens}
        onChange={(monthlyTokens) => onChange({ ...value, monthlyTokens })}
      />
      {value.models.length === 0 && (
        <p className="text-muted-foreground text-[13px]">{t("noModels")}</p>
      )}
      <ul className="flex flex-col gap-2">
        {value.models.map((entry) => (
          <SharedModelRow
            key={`${entry.role} ${entry.providerId} ${entry.model}`}
            entry={entry}
            onRemove={() =>
              onChange({ ...value, models: value.models.filter((item) => item !== entry) })
            }
          />
        ))}
      </ul>
      <AddSharedModel
        onAdd={(entry) => {
          const there = value.models.some(
            (item) =>
              item.role === entry.role &&
              item.providerId === entry.providerId &&
              item.model === entry.model,
          );
          if (!there) onChange({ ...value, models: [...value.models, entry] });
        }}
      />
    </fieldset>
  );
}

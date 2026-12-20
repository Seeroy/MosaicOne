"use client";

import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { MAX_CAP_TOKENS } from "./rights-check.ts";

export function TokenCapInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const t = useTranslations("rights.fields");
  const id = useId();
  const [text, setText] = useState(String(value));

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{t("tokenCap")}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_CAP_TOKENS}
        className="w-48 font-mono"
        value={text}
        aria-invalid={!(Number.isInteger(value) && value > 0 && value <= MAX_CAP_TOKENS)}
        onChange={(event) => {
          setText(event.target.value);
          onChange(Number(event.target.value));
        }}
      />
      <p className="text-muted-foreground text-xs">{t("tokenCapNote")}</p>
    </div>
  );
}

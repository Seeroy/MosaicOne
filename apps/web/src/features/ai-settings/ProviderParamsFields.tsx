"use client";

import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { useTranslations } from "next-intl";

import type { FieldState } from "@/shared/errors/useFieldErrors";
import type { KindView } from "./kinds";

// params with our own labels, module kinds bring their own
const WORDED_PARAMS = ["folderId"] as const;

export function ProviderParamsFields({
  idPrefix,
  params,
  field,
  value,
  onChange,
}: {
  idPrefix: string;
  params: KindView["params"];
  field: (key: string, id: string, hintId: string) => FieldState;
  value: Record<string, string>;
  onChange: (value: Record<string, string>) => void;
}) {
  const t = useTranslations("aiSettings.providers");
  return params.map((param) => {
    const id = `${idPrefix}-${param.key}`;
    const state = field(param.key, id, `${id}-hint`);
    const worded = WORDED_PARAMS.find((key) => key === param.key);
    return (
      <div key={param.key} className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{worded ? t(`params.${worded}.label`) : param.label}</Label>
        <Input
          id={id}
          {...state.control}
          value={value[param.key] ?? ""}
          onChange={(event) => onChange({ ...value, [param.key]: event.target.value })}
          autoComplete="off"
          spellCheck={false}
        />
        {state.error}
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {worded ? t(`params.${worded}.hint`) : param.hint}
        </p>
      </div>
    );
  });
}

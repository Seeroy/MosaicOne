"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import type { ModelValue } from "@mosaic/ui/lib/model-options";
import { Plus, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ModelPicker } from "./ModelPicker";
import { sameModel } from "./role-form.ts";
import type { RoleKey } from "./roles.ts";

const MAX_SPARES = 2;

/** Models asked in order when the chosen one does not answer */
export function RoleSpares({
  role,
  main,
  spares,
  onChange,
}: {
  role: RoleKey;
  main: ModelValue;
  spares: readonly ModelValue[];
  onChange: (spares: readonly ModelValue[]) => void;
}) {
  const t = useTranslations("aiSettings.roles");
  const [adding, setAdding] = useState(false);
  // the last row waits for its model
  const rows: ReadonlyArray<ModelValue | null> = adding ? [...spares, null] : spares;

  const put = (index: number, value: ModelValue | null): void => {
    setAdding(false);
    // asking the same model twice helps nobody
    if (!value || [main, ...spares].some((other) => sameModel(other, value))) return;
    onChange([...spares.slice(0, index), value, ...spares.slice(index + 1)]);
  };
  const remove = (index: number): void => {
    if (index === spares.length) setAdding(false);
    else onChange(spares.filter((_, at) => at !== index));
  };

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm leading-none font-medium">{t("spares")}</legend>
      {rows.map((spare, index) => (
        <div
          // a row is its place in the order
          key={index}
          className="flex items-center gap-2"
        >
          <ModelPicker
            value={spare}
            onChange={(value) => put(index, value)}
            role={role}
            aria-label={t("spare", { index: index + 1 })}
            className="min-w-0 flex-1"
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("removeSpare", { index: index + 1 })}
            onClick={() => remove(index)}
          >
            <X weight="bold" aria-hidden="true" />
          </Button>
        </div>
      ))}
      {rows.length < MAX_SPARES && (
        <Button variant="outline" size="sm" className="self-start" onClick={() => setAdding(true)}>
          <Plus weight="bold" aria-hidden="true" />
          {t("addSpare")}
        </Button>
      )}
    </fieldset>
  );
}

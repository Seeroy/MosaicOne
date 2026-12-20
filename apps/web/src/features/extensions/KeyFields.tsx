"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Trash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import type { Draft } from "./changes.ts";

export interface KeyField {
  name: string;
  description: string;
  required?: boolean;
  secret?: boolean;
  /** a value is stored already; a secret one is never shown */
  filled?: boolean;
  value?: string | null;
}

/** Keys are entered only here, never in the chat */
export function KeyFields({
  fields,
  draft,
  onChange,
}: {
  fields: readonly KeyField[];
  draft: Draft;
  onChange: (draft: Draft) => void;
}) {
  const t = useTranslations("extensions.keys");
  const prefix = useId();
  return (
    <div className="flex flex-col gap-3">
      {fields.map((field) => {
        const id = `${prefix}-${field.name}`;
        const typed = draft[field.name];
        const secret = field.secret ?? true;
        const forgotten = typed === null;
        return (
          <div key={field.name} className="flex flex-col gap-1.5">
            <Label htmlFor={id} className="font-mono text-xs break-all">
              {field.name}
              {field.required === true && (
                <span className="text-muted-foreground"> · {t("required")}</span>
              )}
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id={id}
                type={secret ? "password" : "text"}
                autoComplete="off"
                maxLength={4000}
                value={typed ?? (forgotten ? "" : (field.value ?? ""))}
                placeholder={
                  forgotten ? t("forgotten") : field.filled === true ? t("set") : t("empty")
                }
                onChange={(event) => onChange({ ...draft, [field.name]: event.target.value })}
              />
              {field.filled === true && !forgotten && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("forget", { name: field.name })}
                  title={t("forget", { name: field.name })}
                  onClick={() => onChange({ ...draft, [field.name]: null })}
                >
                  <Trash weight="duotone" />
                </Button>
              )}
            </div>
            {field.description !== "" && (
              <p className="text-muted-foreground text-[13px]">{field.description}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

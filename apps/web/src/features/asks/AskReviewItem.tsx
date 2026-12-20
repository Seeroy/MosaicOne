"use client";

import type { AskCardItem } from "@mosaic/api-client";
import { fieldText, type FormField } from "@mosaic/renderer";
import { type FieldValues, SchemaFields } from "@mosaic/ui/components/schema-form";
import { Button } from "@mosaic/ui/components/ui/button";
import { PencilSimple, Trash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";

export function AskReviewItem({
  item,
  fields,
  values,
  onChange,
  onRemove,
}: {
  item: AskCardItem;
  fields: readonly FormField[];
  values: FieldValues;
  onChange: (values: FieldValues) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("asks");
  const locale = useLanguage();
  const [editing, setEditing] = useState(false);
  return (
    <div className="bg-surface-warm rounded-control flex flex-col gap-2 p-3">
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1 text-sm font-medium">
          {item.title}
          {item.module && (
            <span className="text-muted-foreground ml-2 text-xs font-normal">
              {item.module.name[locale]}
            </span>
          )}
        </p>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("edit")}
          aria-expanded={editing}
          title={t("edit")}
          onClick={() => setEditing((current) => !current)}
        >
          <PencilSimple weight="duotone" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("remove")}
          title={t("remove")}
          onClick={onRemove}
        >
          <Trash weight="duotone" />
        </Button>
      </div>
      {editing ? (
        <SchemaFields fields={fields} values={values} onChange={onChange} />
      ) : (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
          {fields.map((field) => {
            const text = fieldText(values[field.name]);
            return text === "" ? null : (
              <div key={field.name} className="contents">
                <dt className="text-muted-foreground">{field.label}</dt>
                <dd className="text-right font-medium break-words">{text}</dd>
              </div>
            );
          })}
        </dl>
      )}
      {item.error !== null && <ProblemNotice problem={{ code: item.error }} />}
    </div>
  );
}

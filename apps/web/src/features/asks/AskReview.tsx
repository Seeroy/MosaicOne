"use client";

import { type Ask, schemas } from "@mosaic/api-client";
import type { FieldValues } from "@mosaic/ui/components/schema-form";
import { valuesOf } from "@mosaic/ui/components/schema-form";
import { Button } from "@mosaic/ui/components/ui/button";
import { Check, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AskReviewItem } from "./AskReviewItem";
import { sentValues } from "./field-values.ts";
import type { AsksState } from "./useAsks";

/** Nothing is written until the owner confirms */
export function AskReview({ ask, state }: { ask: Ask; state: AsksState }) {
  const t = useTranslations("asks");
  const [edited, setEdited] = useState<Readonly<Record<string, FieldValues>>>({});
  const [removed, setRemoved] = useState<readonly string[]>([]);
  const waiting = ask.card
    .filter((item) => item.state !== "saved" && !removed.includes(item.key))
    .map((item) => {
      const { fields } = schemas.zAskCardItem.parse(item);
      return { item, fields, values: edited[item.key] ?? valuesOf(fields) };
    });
  const confirm = (): void => {
    void state.confirm(ask.id, {
      items: waiting.map(({ item, fields, values }) => ({
        key: item.key,
        values: sentValues(fields, values),
      })),
    });
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">{t("review")}</p>
      <ul className="flex flex-col gap-2">
        {waiting.map(({ item, fields, values }) => (
          <li key={item.key}>
            <AskReviewItem
              item={item}
              fields={fields}
              values={values}
              onChange={(next) => setEdited((current) => ({ ...current, [item.key]: next }))}
              onRemove={() => setRemoved((current) => [...current, item.key])}
            />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant="primary"
          loading={state.busy === ask.id}
          disabled={waiting.length === 0}
          onClick={confirm}
        >
          <Check weight="bold" aria-hidden="true" />
          {t("confirm")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={state.busy === ask.id}
          onClick={() => void state.decide(ask.id, "no")}
        >
          <X weight="bold" aria-hidden="true" />
          {t("discard")}
        </Button>
      </div>
    </div>
  );
}

"use client";

import type { DeleteCalendarEventData } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Trash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** Asks before an event goes; a repeating one can lose this time only or every time */
export function EventDeleteConfirm({
  recurrenceId,
  pending,
  onDelete,
  onCancel,
}: {
  /** the occurrence of a repeating event, null for a single one */
  recurrenceId: string | null;
  pending: boolean;
  onDelete: (query: NonNullable<DeleteCalendarEventData["query"]>) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("calendar");
  return (
    <div
      role="alertdialog"
      aria-label={t("event.deleteTitle")}
      className="border-border bg-surface-warm flex flex-col gap-2 rounded-control border p-3"
    >
      <p className="text-sm font-medium">{t("event.deleteTitle")}</p>
      <div className="flex flex-wrap gap-2">
        {recurrenceId !== null ? (
          <>
            <Button
              type="button"
              variant="destructive"
              loading={pending}
              onClick={() => onDelete({ scope: "this", occurrence: recurrenceId })}
            >
              <Trash weight="bold" aria-hidden="true" />
              {t("event.deleteThis")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={pending}
              onClick={() => onDelete({ scope: "all" })}
            >
              <Trash weight="bold" aria-hidden="true" />
              {t("event.deleteAll")}
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="destructive"
            loading={pending}
            onClick={() => onDelete({ scope: "all" })}
          >
            <Trash weight="bold" aria-hidden="true" />
            {t("event.deleteConfirm")}
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("event.cancel")}
        </Button>
      </div>
    </div>
  );
}

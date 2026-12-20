"use client";

import { Check, CircleNotch } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** What became of the last change of a panel without a button */
export function SaveState({ pending, saved }: { pending: boolean; saved: boolean }) {
  const t = useTranslations("common");
  return (
    <span role="status" className="shrink-0">
      {pending ? (
        <CircleNotch
          weight="bold"
          className="text-muted-foreground size-4 motion-safe:animate-spin"
          aria-label={t("saving")}
        />
      ) : (
        saved && (
          <span className="bg-success/14 text-success inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
            <Check weight="bold" className="size-3.5" aria-hidden="true" />
            {t("saved")}
          </span>
        )
      )}
    </span>
  );
}

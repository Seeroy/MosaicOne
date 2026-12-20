"use client";

import {
  discardModuleSourceMutation,
  listModuleSourcesOptions,
  type ModuleSource,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Sparkle, Trash } from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { DraftDialog } from "./DraftDialog";

export function ModuleSourceList() {
  const t = useTranslations("modules.studio");
  const locale = useLanguage();
  const list = useQuery({ ...listModuleSourcesOptions(), refetchInterval: 15_000 });
  const discard = useMutation({
    ...discardModuleSourceMutation(),
    meta: { success: t("discarded"), error: false },
    onSuccess: () => list.refetch(),
  });
  const [reviewing, setReviewing] = useState<ModuleSource | null>(null);
  const waiting = list.data?.drafts.filter((draft) => !draft.current) ?? [];

  if (waiting.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-label={t("title")}>
      <h2 className="text-sm font-semibold">{t("title")}</h2>
      <FailureNotice error={discard.error} />
      <ul className="flex flex-col gap-2">
        {waiting.map((draft) => (
          <li
            key={draft.name}
            className="bg-card rounded-card shadow-card flex flex-wrap items-center gap-3 p-4"
          >
            <Sparkle weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{draft.title[locale]}</p>
              <p className="text-muted-foreground text-sm">
                {draft.installedVersion === null
                  ? t("new", { version: draft.version })
                  : t("versions", { from: draft.installedVersion, to: draft.version })}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("discard", { name: draft.title[locale] })}
              onClick={() => discard.mutate({ path: { name: draft.name } })}
            >
              <Trash weight="duotone" aria-hidden="true" />
            </Button>
            <Button variant="primary" onClick={() => setReviewing(draft)}>
              {t("review")}
            </Button>
          </li>
        ))}
      </ul>
      <DraftDialog draft={reviewing} onClose={() => setReviewing(null)} />
    </section>
  );
}

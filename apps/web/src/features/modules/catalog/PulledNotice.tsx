"use client";

import type { ModuleCatalog } from "@mosaic/api-client";
import { NoteBox } from "@mosaic/ui/components/note-box";
import { useTranslations } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";

/** Installed modules the catalog has pulled, each with the reason */
export function PulledNotice({
  pulled,
  nameOf,
}: Pick<ModuleCatalog, "pulled"> & { nameOf: (moduleId: string) => string }) {
  const t = useTranslations("modules.catalog");
  const locale = useLanguage();
  return pulled.map(({ moduleId, reason }) => (
    <NoteBox key={moduleId} tone="warn">
      {t("pulled", { name: nameOf(moduleId), reason: reason[locale] })}
    </NoteBox>
  ));
}

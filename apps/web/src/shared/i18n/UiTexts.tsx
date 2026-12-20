"use client";

import { UiTextsProvider } from "@mosaic/ui/components/ui-texts";
import { ModalRoot } from "@mosaic/ui/modals";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Translated labels for `@mosaic/ui`, also renders open dialogs */
export function UiTexts({ children }: { children: ReactNode }) {
  const t = useTranslations("common");
  const pathname = usePathname();
  const texts = {
    close: t("close"),
    cancel: t("cancel"),
    confirm: t("confirm"),
    delete: t("delete"),
    save: t("save"),
    unsaved: t("unsaved"),
    stay: t("stay"),
    discard: t("discard"),
    copy: t("copy"),
    copied: t("copied"),
    more: t("moreActions"),
    from: t("rangeFrom"),
    to: t("rangeTo"),
  };
  return (
    <UiTextsProvider texts={texts}>
      {children}
      <ModalRoot location={pathname} />
    </UiTextsProvider>
  );
}

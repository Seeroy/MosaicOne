"use client";

import type { CatalogModule } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowCircleUp, Check, DownloadSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** What can be done about a module of the catalog, or why nothing can */
export function CatalogState({
  module,
  onInstall,
}: {
  module: CatalogModule;
  onInstall: () => void;
}) {
  const t = useTranslations("modules.catalog");
  switch (module.state) {
    case "new":
      return (
        <Button size="sm" onClick={onInstall}>
          <DownloadSimple weight="duotone" aria-hidden="true" />
          {t("install")}
        </Button>
      );
    case "update":
      return (
        <Button size="sm" variant="primary" onClick={onInstall}>
          <ArrowCircleUp weight="duotone" aria-hidden="true" />
          {t("updateTo", { version: module.version })}
        </Button>
      );
    case "current":
      return (
        <span className="text-success inline-flex h-8 items-center gap-1.5 text-[13px] font-medium">
          <Check weight="bold" className="size-4" aria-hidden="true" />
          {t("installed")}
        </span>
      );
    case "incompatible":
      return <span className="text-muted-foreground text-[13px]">{t("incompatible")}</span>;
    default:
      return module.state satisfies never;
  }
}

"use client";

import type { CatalogModule } from "@mosaic/api-client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { ArrowSquareOut } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { formatBytes } from "@/features/artifacts/artifact-meta.ts";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { CatalogState } from "./CatalogState";
import { ChangelogList } from "./ChangelogList";

/** Everything the catalog says about one module */
export function CatalogDialog({
  module,
  open,
  nameOf,
  onInstall,
  onClose,
}: {
  module: CatalogModule | null;
  open: boolean;
  nameOf: (moduleId: string) => string;
  onInstall: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("modules.catalog");
  const locale = useLanguage();
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto sm:max-w-xl">
        {module && (
          <>
            <DialogHeader>
              <DialogTitle>{module.name[locale]}</DialogTitle>
            </DialogHeader>
            <p className="text-sm">{module.description[locale]}</p>
            <p className="text-muted-foreground text-sm">
              {t("facts", {
                version: module.version,
                author: module.author,
                license: module.license,
                size: formatBytes(module.size, locale),
              })}
            </p>
            {module.needs.length > 0 && (
              <p className="text-muted-foreground text-sm">
                {t("needs", { modules: module.needs.map(nameOf).join(", ") })}
              </p>
            )}
            <ChangelogList changelog={module.changelog} installed={module.installedVersion} />
            <div className="border-border flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <CatalogState module={module} onInstall={onInstall} />
              {module.source !== null && (
                <a
                  href={module.source}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-small inline-flex items-center gap-1 text-[13px] outline-none focus-visible:ring-2"
                >
                  {t("source")}
                  <ArrowSquareOut weight="duotone" className="size-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

"use client";

import type { CatalogModule } from "@mosaic/api-client";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Info } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { moduleIcon } from "@/features/shell/useModuleNav.ts";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { CatalogState } from "./CatalogState";

export function CatalogCard({
  module,
  onInstall,
  onDetails,
}: {
  module: CatalogModule;
  onInstall: () => void;
  onDetails: () => void;
}) {
  const t = useTranslations("modules.catalog");
  const locale = useLanguage();
  const Mark = moduleIcon(module.tile.icon);
  return (
    <li className="flex">
      <Card className="min-w-0 flex-1 gap-3 p-4">
        <div className="flex items-center gap-3">
          <ModuleTile color={module.tile.color}>
            <Mark weight="duotone" className="size-4" />
          </ModuleTile>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-semibold">{module.name[locale]}</h2>
            <p className="text-meta font-mono text-xs">
              {module.state === "update" && `v${module.installedVersion} → `}v{module.version}
            </p>
          </div>
        </div>
        <p className="text-muted-foreground line-clamp-3 text-[13px]">
          {module.description[locale]}
        </p>
        <div className="border-border mt-auto flex items-center justify-between gap-2 border-t pt-3">
          <CatalogState module={module} onInstall={onInstall} />
          <Button size="sm" variant="ghost" onClick={onDetails}>
            <Info weight="duotone" aria-hidden="true" />
            {t("details")}
          </Button>
        </div>
      </Card>
    </li>
  );
}

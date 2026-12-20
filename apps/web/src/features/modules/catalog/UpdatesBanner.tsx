"use client";

import type { CatalogModule } from "@mosaic/api-client";
import { IconTile } from "@mosaic/ui/components/icon-tile";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { ArrowCircleUp } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";

/** Nothing while every module is the newest */
export function UpdatesBanner({
  updates,
  onInstall,
}: {
  updates: CatalogModule[];
  onInstall: (modules: CatalogModule[]) => void;
}) {
  const t = useTranslations("modules.catalog");
  const locale = useLanguage();
  if (updates.length === 0) return null;
  return (
    <Card className="flex-row flex-wrap items-center gap-3 p-4">
      <IconTile icon={ArrowCircleUp} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-[15px] font-semibold">{t("updates", { count: updates.length })}</p>
        <p className="text-muted-foreground text-[13px]">
          {updates.map(({ name, version }) => `${name[locale]} ${version}`).join(", ")}
        </p>
      </div>
      <Button variant="primary" onClick={() => onInstall(updates)}>
        <ArrowCircleUp weight="duotone" aria-hidden="true" />
        {t("updateAll", { count: updates.length })}
      </Button>
    </Card>
  );
}

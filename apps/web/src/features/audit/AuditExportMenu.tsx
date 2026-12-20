"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@mosaic/ui/components/ui/popover";
import { DownloadSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

const FORMATS = ["csv", "json"] as const;

export function AuditExportMenu({
  pending,
  onExport,
}: {
  pending: boolean;
  onExport: (format: (typeof FORMATS)[number]) => void;
}) {
  const t = useTranslations("audit");
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="outline" loading={pending}>
            <DownloadSimple weight="duotone" aria-hidden="true" />
            {t("export")}
          </Button>
        }
      />
      <PopoverContent align="end" className="flex w-56 flex-col gap-2 p-3">
        <p className="text-muted-foreground text-xs">{t("exportHint")}</p>
        {FORMATS.map((kind) => (
          <Button key={kind} onClick={() => onExport(kind)}>
            {kind.toUpperCase()}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { PAGE_SIZE } from "./useArtifacts.ts";

export function ArtifactPager({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("artifacts");
  const to = Math.min(total, (page + 1) * PAGE_SIZE);
  return (
    <div className="flex items-center justify-between gap-3">
      <Button variant="ghost" size="sm" disabled={page === 0} onClick={() => onPage(page - 1)}>
        <CaretLeft weight="bold" aria-hidden="true" />
        {t("previous")}
      </Button>
      <span className="text-muted-foreground font-mono text-xs">
        {t("range", { from: page * PAGE_SIZE + 1, to, total })}
      </span>
      <Button variant="ghost" size="sm" disabled={to >= total} onClick={() => onPage(page + 1)}>
        <CaretRight weight="bold" aria-hidden="true" />
        {t("next")}
      </Button>
    </div>
  );
}

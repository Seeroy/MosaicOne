"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { CornersOut, Minus, Plus } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";

export function ZoomBar({
  zoom,
  onStep,
  onFit,
}: {
  zoom: number;
  onStep: (direction: 1 | -1) => void;
  onFit: () => void;
}) {
  const t = useTranslations("artifacts.viewer");
  const format = useFormatter();
  return (
    <div role="group" aria-label={t("zoom")} className="flex items-center gap-0.5">
      <Button variant="ghost" size="icon-sm" aria-label={t("zoomOut")} onClick={() => onStep(-1)}>
        <Minus weight="bold" />
      </Button>
      <output className="text-meta w-11 text-center font-mono text-[11px] tabular-nums">
        {format.number(zoom, { style: "percent", maximumFractionDigits: 0 })}
      </output>
      <Button variant="ghost" size="icon-sm" aria-label={t("zoomIn")} onClick={() => onStep(1)}>
        <Plus weight="bold" />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={t("fit")} onClick={onFit}>
        <CornersOut weight="regular" />
      </Button>
    </div>
  );
}

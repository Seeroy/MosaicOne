"use client";

import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import type { TourStep } from "./steps.ts";

export function TourHeader({
  step,
  position,
  total,
  onSkipAll,
}: {
  step: TourStep;
  position: number;
  total: number;
  onSkipAll: (() => void) | null;
}) {
  const t = useTranslations("tour");
  const Mark = step.icon;
  return (
    <div className="flex items-center gap-3">
      {step.words.kind === "module" ? (
        <ModuleTile color={step.words.color} className="size-10">
          <Mark weight="duotone" className="size-5" />
        </ModuleTile>
      ) : (
        <span className="bg-accent-soft text-accent-text rounded-small grid size-10 shrink-0 place-items-center">
          <Mark weight="duotone" className="size-5" aria-hidden="true" />
        </span>
      )}
      <span className="text-meta flex-1 font-mono text-xs whitespace-nowrap">
        {t("position", { n: position, total })}
      </span>
      {onSkipAll && (
        <Button variant="ghost" size="sm" onClick={onSkipAll}>
          {t("skipAll")}
        </Button>
      )}
    </div>
  );
}

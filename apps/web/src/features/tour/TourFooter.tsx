"use client";

import { CaretLeft, CaretRight, Check } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { Progress } from "@mosaic/ui/components/ui/progress";

export function TourFooter({
  position,
  total,
  primary,
  onBack,
  onSkip,
  onNext,
}: {
  position: number;
  total: number;
  primary: RefObject<HTMLButtonElement | null>;
  onBack: (() => void) | null;
  onSkip: (() => void) | null;
  onNext: () => void;
}) {
  const t = useTranslations("tour");
  const last = position === total;
  return (
    <>
      <Progress
        value={position}
        max={total}
        label={t("position", { n: position, total })}
        className="h-1 shrink-0"
      />
      <div className="flex items-center gap-2">
        {onBack && (
          <Button variant="ghost" onClick={onBack}>
            <CaretLeft weight="bold" aria-hidden="true" />
            {t("back")}
          </Button>
        )}
        <span className="flex-1" />
        {onSkip && (
          <Button variant="outline" onClick={onSkip}>
            {t("skip")}
          </Button>
        )}
        <Button ref={primary} variant="primary" onClick={onNext}>
          {last ? t("done") : t("next")}
          {last ? (
            <Check weight="bold" aria-hidden="true" />
          ) : (
            <CaretRight weight="bold" aria-hidden="true" />
          )}
        </Button>
      </div>
    </>
  );
}

"use client";

import { Signpost } from "@phosphor-icons/react";
import { Spotlight } from "@mosaic/ui/components/spotlight";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import { useRef } from "react";

export function TourIntro({
  resumed,
  onStart,
  onSkipAll,
}: {
  resumed: boolean;
  onStart: () => void;
  onSkipAll: () => void;
}) {
  const t = useTranslations("tour");
  const primary = useRef<HTMLButtonElement>(null);
  const words = resumed ? "resume" : "intro";
  return (
    <Spotlight
      target={null}
      title={t(`${words}.title`)}
      text={t(`${words}.text`)}
      initialFocus={primary}
      onDismiss={onSkipAll}
      header={
        <span className="bg-accent-soft text-accent-text rounded-small grid size-12 place-items-center">
          <Signpost weight="duotone" className="size-6" aria-hidden="true" />
        </span>
      }
    >
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <Button variant="outline" onClick={onSkipAll}>
          {t("skipTour")}
        </Button>
        <Button ref={primary} variant="primary" onClick={onStart}>
          {t(`${words}.start`)}
        </Button>
      </div>
    </Spotlight>
  );
}

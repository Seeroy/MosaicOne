"use client";

import { Signpost } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import { useTourActions } from "./useTourActions.ts";

export function TourRestartSection() {
  const t = useTranslations("tour.restart");
  const actions = useTourActions();
  return (
    <section
      aria-labelledby="tour-title"
      className="bg-surface-solid rounded-card flex flex-wrap items-center gap-3.5 p-5 shadow-sm ring-1 ring-border"
    >
      <span className="bg-accent-soft text-accent-text rounded-small grid size-10 shrink-0 place-items-center">
        <Signpost weight="duotone" className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <h2 id="tour-title" className="text-[15px] leading-snug font-medium">
          {t("title")}
        </h2>
        <p className="text-muted-foreground mt-0.5 text-[13px] leading-snug">{t("text")}</p>
      </div>
      <Button variant="outline" loading={actions.restarting} onClick={actions.restart}>
        {t("action")}
      </Button>
    </section>
  );
}

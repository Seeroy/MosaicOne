"use client";

import { Card } from "@mosaic/ui/components/ui/card";
import { PuzzlePiece } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { ModuleSlot } from "@/shared/modules/ModuleSlot";
import { useSlot } from "@/shared/modules/useSlot";

/** Modules that can import fill this slot */
export function ImportStep() {
  const t = useTranslations("onboarding.import");
  const offered = useSlot("onboarding.import").length;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">{t("text")}</p>
      {offered === 0 ? (
        <Card className="flex-row items-center gap-3 p-4">
          <PuzzlePiece weight="duotone" className="text-meta size-6 shrink-0" aria-hidden="true" />
          <p className="text-sm">{t("none")}</p>
        </Card>
      ) : (
        <ModuleSlot slot="onboarding.import" className="flex flex-col gap-3" />
      )}
    </div>
  );
}

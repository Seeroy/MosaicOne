"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import type { OverLimitPrompt } from "@/features/chat/useOverLimit.ts";

/** Consent over a spending limit is asked inside the palette, not in another window */
export function AskConsent({ prompt }: { prompt: OverLimitPrompt }) {
  const t = useTranslations("palette.ask.overLimit");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="min-w-0 flex-1 text-sm">{t("question")}</p>
      <Button size="sm" variant="ghost" onClick={() => prompt.answer(false)}>
        {t("no")}
      </Button>
      <Button size="sm" variant="primary" onClick={() => prompt.answer(true)}>
        {t("yes")}
      </Button>
    </div>
  );
}

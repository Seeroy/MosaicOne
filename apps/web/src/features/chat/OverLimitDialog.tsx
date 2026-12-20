"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useLocale, useTranslations } from "next-intl";
import type { OverLimitPrompt } from "./useOverLimit.ts";

export function OverLimitDialog({ prompt }: { prompt: OverLimitPrompt | null }) {
  const t = useTranslations("chat.overLimit");
  const locale = useLocale();
  const cost = prompt?.costRub?.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return (
    <Dialog open={prompt !== null} onOpenChange={(open) => !open && prompt?.answer(false)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {cost === undefined ? t("askUnknown") : t("ask", { cost })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => prompt?.answer(false)}>
            {t("no")}
          </Button>
          <Button variant="primary" onClick={() => prompt?.answer(true)}>
            {t("yes")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

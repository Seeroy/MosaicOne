"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { CardHeader, CardTitle, CardDescription, CardContent } from "@mosaic/ui/components/ui/card";
import { EnvelopeSimple, TelegramLogo } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

export function LoginIdle({ busy, onStart }: { busy: boolean; onStart: () => void }) {
  const t = useTranslations("login");
  return (
    <>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("subtitle")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-7 pb-8">
        <Button
          variant="primary"
          size="lg"
          className="w-full"
          loading={busy}
          onClick={onStart}
          autoFocus
        >
          <TelegramLogo weight="fill" className="size-5" />
          {t("submit")}
        </Button>
        <p className="text-muted-foreground flex items-start gap-2 text-[13px]">
          <EnvelopeSimple weight="duotone" className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {t("noAccount")}
        </p>
      </CardContent>
    </>
  );
}

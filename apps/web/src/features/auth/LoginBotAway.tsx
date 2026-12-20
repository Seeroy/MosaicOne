"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@mosaic/ui/components/ui/card";
import { ArrowClockwise } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** the request exists, but there is no bot to open it in */
export function LoginBotAway({ onBack }: { onBack: () => void }) {
  const t = useTranslations("login");
  return (
    <>
      <CardHeader>
        <CardTitle className="text-[24px]">{t("botAwayTitle")}</CardTitle>
        <CardDescription>{t("botAwayHint")}</CardDescription>
      </CardHeader>
      <CardContent className="pt-6 pb-8">
        <Button variant="outline" className="w-full" onClick={onBack}>
          <ArrowClockwise weight="bold" aria-hidden="true" />
          {t("botAwayBack")}
        </Button>
      </CardContent>
    </>
  );
}

"use client";

import { CardHeader, CardTitle, CardDescription, CardContent } from "@mosaic/ui/components/ui/card";
import { useTranslations } from "next-intl";
import { CodeTiles } from "./CodeTiles";

export function LoginConfirmed() {
  const t = useTranslations("login");
  return (
    <>
      <CardHeader>
        <CardTitle className="text-[24px]">{t("confirmedTitle")}</CardTitle>
        <CardDescription>{t("confirmedHint")}</CardDescription>
      </CardHeader>
      <CardContent className="pt-6 pb-8">
        <CodeTiles code="••••••" done />
      </CardContent>
    </>
  );
}

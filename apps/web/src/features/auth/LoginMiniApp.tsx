"use client";

import { CardHeader, CardTitle, CardDescription, CardContent } from "@mosaic/ui/components/ui/card";
import { Progress } from "@mosaic/ui/components/ui/progress";
import { useTranslations } from "next-intl";

export function LoginMiniApp() {
  const t = useTranslations("login");
  return (
    <>
      <CardHeader>
        <CardTitle className="text-[24px]">{t("miniAppTitle")}</CardTitle>
        <CardDescription>{t("miniAppHint")}</CardDescription>
      </CardHeader>
      <CardContent className="pt-6 pb-8">
        <Progress value={null} className="h-1" />
      </CardContent>
    </>
  );
}

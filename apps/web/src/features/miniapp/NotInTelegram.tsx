"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { DeviceMobile, ArrowSquareOut } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";

/** The Mini App needs Telegram signed data, the web has its own login */
export function NotInTelegram() {
  const t = useTranslations("miniApp");
  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <Card className="max-w-sm gap-3 p-6 text-center">
        <DeviceMobile
          weight="duotone"
          className="text-accent-text mx-auto size-10"
          aria-hidden="true"
        />
        <h1 className="text-lg font-semibold">{t("outsideTitle")}</h1>
        <p className="text-muted-foreground text-sm">{t("outsideHint")}</p>
        <Button variant="primary" render={<Link href="/login" />}>
          <ArrowSquareOut weight="bold" aria-hidden="true" />
          {t("openWeb")}
        </Button>
      </Card>
    </div>
  );
}

"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Plug } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";

/** There is nothing to choose a model from yet */
export function NoProviders() {
  const t = useTranslations("aiSettings.providers");
  return (
    <Card className="items-center gap-4 px-6 py-12 text-center">
      <Plug weight="duotone" className="text-meta size-14" aria-hidden="true" />
      <p className="text-muted-foreground max-w-sm text-sm">{t("empty")}</p>
      <Button variant="primary" render={<Link href="/settings/providers" />}>
        {t("add")}
      </Button>
    </Card>
  );
}

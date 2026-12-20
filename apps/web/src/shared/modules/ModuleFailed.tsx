"use client";

import { WarningCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";

export function ModuleFailed({ slug }: { slug: string }) {
  const t = useTranslations("moduleHost");
  return (
    <p role="alert" className="text-muted-foreground flex items-center gap-2 text-sm">
      <WarningCircle weight="duotone" className="text-danger size-4 shrink-0" aria-hidden="true" />
      <span>
        {t("failed", { slug })}{" "}
        <Link href="/settings/logs" className="text-accent-text underline underline-offset-4">
          {t("openLogs")}
        </Link>
      </span>
    </p>
  );
}

"use client";

import { Warning } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

export function RiskNote() {
  const t = useTranslations("extensions");
  return (
    <p className="border-warn/40 bg-warn/10 rounded-control flex gap-2 border p-3 text-sm">
      <Warning weight="duotone" className="text-warn mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{t("risk")}</span>
    </p>
  );
}

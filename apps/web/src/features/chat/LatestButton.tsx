"use client";

import { ArrowDown } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

export function LatestButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("chat");
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-accent-soft text-accent-text focus-visible:ring-ring flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium outline-none focus-visible:ring-2 pointer-coarse:py-2"
    >
      <ArrowDown weight="bold" className="size-3.5" aria-hidden="true" />
      {t("latest")}
    </button>
  );
}

"use client";

import { Info } from "@phosphor-icons/react";
import { getAiStatusOptions } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { PAGE_LINK } from "@/shared/navigation/transitions";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";

const LINK =
  "text-accent-text focus-visible:ring-ring rounded-small underline-offset-4 outline-none hover:underline focus-visible:ring-2";

export function AiUnavailableNotice({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("chat.unavailable");
  const status = useQuery(getAiStatusOptions());
  const reason = status.data?.reason;
  if (!reason) return null;
  const spent = reason === "limit_day" || reason === "limit_period";
  return (
    <p
      role="status"
      className={cn(
        "text-muted-foreground flex items-center gap-x-2 gap-y-1 rounded-control text-[13px]",
        compact ? "px-1 text-xs" : "bg-surface-solid border-border flex-wrap border px-3 py-2",
      )}
    >
      <Info weight="duotone" className="text-accent-text size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        {t(compact && reason === "not_configured" ? "noModelShort" : reason)}
      </span>
      {spent ? (
        <Link href="/settings/usage" transitionTypes={PAGE_LINK} className={LINK}>
          {t("limits")}
        </Link>
      ) : (
        <Link
          href={reason === "not_configured" ? "/settings/models" : "/settings/ai"}
          transitionTypes={PAGE_LINK}
          className={LINK}
        >
          {t("settings")}
        </Link>
      )}
    </p>
  );
}

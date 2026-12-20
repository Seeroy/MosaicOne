"use client";

import type { AiProvider } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { UsersThree } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** A connection of the administrator: there is nothing of it to see or to change */
export function SharedProviderRow({ provider }: { provider: AiProvider }) {
  const t = useTranslations("rights.shared");
  return (
    <li className="bg-surface-solid border-border rounded-control flex items-center gap-3 border px-4 py-3">
      <span className="bg-accent-soft text-accent-text rounded-small grid size-9 shrink-0 place-items-center">
        <UsersThree weight="duotone" className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{provider.name}</p>
        <p className="text-muted-foreground text-xs">
          {t("models", { count: provider.modelCount })}
        </p>
      </div>
      <Badge variant="outline">{t("badge")}</Badge>
    </li>
  );
}

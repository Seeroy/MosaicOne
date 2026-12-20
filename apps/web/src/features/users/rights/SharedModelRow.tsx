"use client";

import { type AccountRights, listAiProvidersOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { X } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { AI_ROLE_KEYS } from "./ai-roles.ts";

export function SharedModelRow({
  entry,
  onRemove,
}: {
  entry: AccountRights["shared"]["models"][number];
  onRemove: () => void;
}) {
  const t = useTranslations("rights");
  const providers = useQuery(listAiProvidersOptions());
  const provider = providers.data?.providers.find((item) => item.id === entry.providerId);
  const role = AI_ROLE_KEYS.find((item) => item === entry.role);

  return (
    <li className="bg-surface-warm rounded-control flex items-center gap-2 py-1.5 pr-1.5 pl-3">
      <Badge variant="secondary">{role ? t(`role.${role}`) : entry.role}</Badge>
      <span className="min-w-0 flex-1 truncate font-mono text-xs">{entry.model}</span>
      <span className="text-meta truncate text-xs">{provider?.name ?? t("fields.gone")}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("fields.remove", { model: entry.model })}
        onClick={onRemove}
      >
        <X weight="bold" aria-hidden="true" />
      </Button>
    </li>
  );
}

"use client";

import {
  type ApiTokenList,
  listApiTokensQueryKey,
  revokeApiTokenMutation,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { confirmDialog } from "@mosaic/ui/modals";
import { Trash } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { KEY_SECTION_IDS } from "./PermissionTable";

export function ApiKeyRow({ item }: { item: ApiTokenList["tokens"][number] }) {
  const t = useTranslations("apiKeys");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const revoke = useMutation({
    ...revokeApiTokenMutation(),
    meta: { success: t("revoked") },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listApiTokensQueryKey() }),
  });
  const sectionName = (id: string): string => {
    const known = KEY_SECTION_IDS.find((section) => section === id);
    return known ? t(`permissions.sections.${known}`) : id;
  };
  const askToRevoke = async (): Promise<void> => {
    const sure = await confirmDialog({
      title: t("revoke"),
      description: t("revokeConfirm", { name: item.name }),
      destructive: true,
    });
    if (sure) revoke.mutate({ path: { id: item.id } });
  };
  const facts = [
    item.modules.length > 0 ? item.modules.join(", ") : t("allModules"),
    item.lastUsedAt
      ? t("lastUsed", { when: format.relativeTime(new Date(item.lastUsedAt)) })
      : t("neverUsed"),
    item.expiresAt &&
      t("expires", {
        date: format.dateTime(new Date(item.expiresAt), {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      }),
  ].filter(Boolean);

  return (
    <li className="bg-surface-solid rounded-card ring-border flex flex-wrap items-center gap-3 px-4 py-3 shadow-sm ring-1">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-medium">{item.name}</span>
          {Object.entries(item.permissions).map(([section, level]) => (
            <Badge key={section} variant={level === "write" ? "secondary" : "outline"}>
              {sectionName(section)}
              {level === "write" && ` · ${t("permissions.write")}`}
            </Badge>
          ))}
          {item.mcp && <Badge variant="outline">MCP</Badge>}
        </div>
        <p className="text-muted-foreground text-sm">
          <span className="font-mono text-xs">{item.prefix}...</span>
          {` · ${facts.join(" · ")}`}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        loading={revoke.isPending}
        onClick={() => void askToRevoke()}
      >
        <Trash weight="duotone" aria-hidden="true" />
        {t("revoke")}
      </Button>
    </li>
  );
}

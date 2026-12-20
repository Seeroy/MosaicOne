"use client";

import { confirmDialog } from "@mosaic/ui/modals";
import {
  ArrowsClockwise,
  DotsThree,
  Gauge,
  PencilSimple,
  Plug,
  SealQuestion,
  Trash,
} from "@phosphor-icons/react";
import {
  deleteAiProviderMutation,
  listAiModelsQueryKey,
  listAiProvidersQueryKey,
  listAiRolesQueryKey,
  refreshAiModelsMutation,
  type AiProvider,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { buttonVariants } from "@mosaic/ui/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import type { KindView } from "./kinds";
import { EditProviderDialog } from "./EditProviderDialog";
import { ProviderLimitsDialog } from "./ProviderLimitsDialog";

export function ProviderRow({
  provider,
  kind,
}: {
  provider: AiProvider;
  /** absent while the kinds load, or when the module that adds this one is off */
  kind: KindView | undefined;
}) {
  const t = useTranslations("aiSettings.providers");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const [menu, setMenu] = useState(false);
  const [limits, setLimits] = useState(false);
  const [editing, setEditing] = useState(false);

  const reload = (): void => {
    void queryClient.invalidateQueries({ queryKey: listAiProvidersQueryKey() });
    void queryClient.invalidateQueries({
      queryKey: listAiModelsQueryKey({ path: { id: provider.id } }),
    });
    void queryClient.invalidateQueries({ queryKey: listAiRolesQueryKey() });
  };
  // a failed refresh keeps the stored list, but the row has to say that it failed
  const refresh = useMutation({
    ...refreshAiModelsMutation(),
    onSettled: reload,
    meta: { success: t("refreshed"), error: false },
  });
  const remove = useMutation({
    ...deleteAiProviderMutation(),
    onSuccess: reload,
    meta: { success: t("removed"), error: false },
  });

  const disconnect = async (): Promise<void> => {
    const confirmed = await confirmDialog({
      title: t("removeConfirm", { name: provider.name }),
      description: t("removeConfirmText"),
      destructive: true,
    });
    if (confirmed) remove.mutate({ path: { id: provider.id } });
  };
  const fetched = provider.modelsFetchedAt === null ? null : new Date(provider.modelsFetchedAt);

  return (
    <li
      className="bg-surface-solid border-border flex flex-col gap-2 rounded-control border px-4 py-3"
      onContextMenu={(event) => {
        event.preventDefault();
        setMenu(true);
      }}
    >
      <div className="flex items-center gap-3">
        <span className="bg-accent-soft text-accent-text grid size-9 shrink-0 place-items-center rounded-small">
          <Plug weight="duotone" className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-medium">
            {provider.name}
            {!provider.available && <Badge variant="destructive">{t("unavailable")}</Badge>}
          </p>
          <p className="text-meta truncate font-mono text-xs">
            {provider.kind} · {provider.baseUrl}
          </p>
          <p className="text-muted-foreground text-xs" role="status">
            {refresh.isPending
              ? t("refreshing")
              : fetched
                ? t("models", {
                    count: provider.modelCount,
                    at: format.dateTime(fetched, {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                  })
                : t("noModels")}
            {provider.modelsErrorCode !== null && !refresh.isPending && (
              <span className="text-destructive"> · {t("refreshFailed")}</span>
            )}
          </p>
          {provider.keyUnverified && (
            <p className="text-muted-foreground flex items-start gap-1.5 text-xs">
              <SealQuestion weight="duotone" className="mt-px size-4 shrink-0" aria-hidden="true" />
              {t("keyUnverified")}
            </p>
          )}
        </div>
        <DropdownMenu open={menu} onOpenChange={setMenu}>
          <DropdownMenuTrigger
            className={buttonVariants({ variant: "ghost", size: "icon" })}
            aria-label={t("menu", { name: provider.name })}
          >
            <DotsThree weight="bold" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem
              disabled={!provider.available || refresh.isPending}
              onClick={() => refresh.mutate({ path: { id: provider.id } })}
            >
              <ArrowsClockwise weight="duotone" />
              {t("refresh")}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!kind} onClick={() => setEditing(true)}>
              <PencilSimple weight="duotone" />
              {t("edit")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLimits(true)}>
              <Gauge weight="duotone" />
              {t("limits")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => void disconnect()}>
              <Trash weight="duotone" />
              {t("remove")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <FailureNotice error={refresh.error} />
      <FailureNotice error={remove.error} />
      {limits && <ProviderLimitsDialog provider={provider} onClose={() => setLimits(false)} />}
      {editing && kind && (
        <EditProviderDialog provider={provider} kind={kind} onClose={() => setEditing(false)} />
      )}
    </li>
  );
}

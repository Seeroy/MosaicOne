"use client";

import {
  approveModuleInstallRequestMutation,
  declineModuleInstallRequestMutation,
  listModuleInstallRequestsQueryKey,
  type ModuleInstallRequest,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Check, X } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { useToast } from "@/shared/toast/useToast";
import { EntryBadges } from "../install/EntryBadges";
import { EntryPermissions } from "../install/EntryPermissions";
import { InstallWarning } from "../install/InstallWarning";
import { StepUpGate } from "../StepUpGate";
import { useRefreshModules } from "../useModulePackages";

/** The same review as an uploaded file gets; the yes here is the one Telegram would give */
export function InstallRequestDialog({
  request,
  onClose,
}: {
  request: ModuleInstallRequest | null;
  onClose: () => void;
}) {
  const t = useTranslations("modules.requests");
  const install = useTranslations("modules.install");
  const locale = useLanguage();
  const toast = useToast();
  const queryClient = useQueryClient();
  const refreshModules = useRefreshModules();
  const refresh = async (): Promise<void> => {
    await Promise.all([
      refreshModules(),
      queryClient.invalidateQueries({ queryKey: listModuleInstallRequestsQueryKey() }),
    ]);
  };
  const approve = useMutation({
    ...approveModuleInstallRequestMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: async (installed) => {
      toast.show(t("installed", { name: installed.name[locale] }));
      await refresh();
      onClose();
    },
    onError: () => void refresh(),
  });
  const decline = useMutation({
    ...declineModuleInstallRequestMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: async () => {
      if (request) toast.show(t("declined", { name: request.review.name[locale] }));
      await refresh();
      onClose();
    },
    onError: () => void refresh(),
  });
  const close = (): void => {
    approve.reset();
    decline.reset();
    onClose();
  };
  const busy = approve.isPending || decline.isPending;
  const failure = approve.error ?? decline.error;

  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && !busy && close()}>
      {request && (
        <DialogContent className="flex max-h-[90dvh] flex-col gap-4 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {t(request.review.installedVersion === null ? "installTitle" : "updateTitle", {
                name: request.review.name[locale],
              })}
            </DialogTitle>
            <DialogDescription>{request.review.description[locale]}</DialogDescription>
          </DialogHeader>
          <div className="-mx-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2 py-1">
            <p className="text-meta font-mono text-xs">
              {request.review.moduleId} · {t(`source.${request.source}`)}
            </p>
            <EntryBadges review={request.review} />
            {request.review.signatureConcern !== null && (
              <InstallWarning text={install(`concern.${request.review.signatureConcern}`)} />
            )}
            <EntryPermissions review={request.review} />
            <div className="bg-surface-warm rounded-small flex flex-col gap-1 p-3 text-sm">
              <p>{t("isolation")}</p>
              <p className="text-muted-foreground">{t("telegram")}</p>
            </div>
          </div>
          {failure && (
            <StepUpGate
              error={failure}
              onOpened={() => {
                approve.reset();
                decline.reset();
              }}
            />
          )}
          <DialogFooter>
            <Button
              variant="ghost"
              disabled={busy}
              loading={decline.isPending}
              onClick={() => decline.mutate({ path: { id: request.id } })}
            >
              <X weight="bold" aria-hidden="true" />
              {t("decline")}
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              loading={approve.isPending}
              onClick={() => approve.mutate({ path: { id: request.id } })}
            >
              <Check weight="bold" aria-hidden="true" />
              {t(request.review.installedVersion === null ? "install" : "update")}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

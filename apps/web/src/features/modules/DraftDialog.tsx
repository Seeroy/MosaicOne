"use client";

import { installModuleSourceMutation, type ModuleSource } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Check, Warning } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { useToast } from "@/shared/toast/useToast";
import { DraftSources } from "./DraftSources";
import { PermissionRow } from "./PermissionRow";
import { StepUpGate } from "./StepUpGate";
import { useRefreshModules } from "./useModulePackages";

export function DraftDialog({
  draft,
  onClose,
}: {
  draft: ModuleSource | null;
  onClose: () => void;
}) {
  const t = useTranslations("modules.studio");
  const permissions = useTranslations("modules.permissions");
  const common = useTranslations("common");
  const locale = useLanguage();
  const toast = useToast();
  const refresh = useRefreshModules();
  const install = useMutation({
    ...installModuleSourceMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: async (installed) => {
      toast.show(t("installed", { name: installed.name[locale] }));
      await refresh();
      onClose();
    },
  });
  const close = (): void => {
    install.reset();
    onClose();
  };

  return (
    <Dialog open={draft !== null} onOpenChange={(open) => !open && close()}>
      {draft && (
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {draft.installedVersion === null
                ? t("installTitle", { name: draft.title[locale] })
                : t("updateTitle", { name: draft.title[locale] })}
            </DialogTitle>
            <DialogDescription>{draft.description[locale]}</DialogDescription>
          </DialogHeader>
          <p className="text-meta font-mono text-xs">
            {draft.moduleId} ·{" "}
            {draft.installedVersion === null
              ? draft.version
              : t("versions", { from: draft.installedVersion, to: draft.version })}
          </p>
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">
              {permissions("title", { count: draft.permissions.length })}
            </h3>
            {draft.permissions.length === 0 ? (
              <p className="text-muted-foreground text-sm">{permissions("none")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {draft.permissions.map((permission) => (
                  <PermissionRow
                    key={permission.id}
                    permission={permission}
                    added={draft.installedVersion !== null && permission.added}
                  />
                ))}
              </ul>
            )}
            {draft.removed.length > 0 && (
              <p className="text-muted-foreground text-sm">
                {t("removed", {
                  rights: draft.removed.map((item) => permissions(`kinds.${item.id}`)).join(", "),
                })}
              </p>
            )}
          </section>
          <div className="bg-surface-warm rounded-small flex gap-2 p-3 text-sm">
            <Warning weight="duotone" className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <p>{t("isolated")}</p>
              {draft.ownScreens && <p className="font-medium">{t("ownScreens")}</p>}
            </div>
          </div>
          <DraftSources name={draft.name} />
          {install.isError && <StepUpGate error={install.error} onOpened={() => install.reset()} />}
          <DialogFooter>
            <Button variant="ghost" onClick={close}>
              {common("cancel")}
            </Button>
            <Button
              variant="primary"
              loading={install.isPending}
              onClick={() =>
                install.mutate({ path: { name: draft.name }, body: { sha256: draft.sha256 } })
              }
            >
              <Check weight="bold" aria-hidden="true" />
              {draft.installedVersion === null ? t("install") : t("update")}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

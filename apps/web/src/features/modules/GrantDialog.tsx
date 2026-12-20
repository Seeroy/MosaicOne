"use client";

import { grantModulePermissionMutation, type ModulePackage } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Check } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { StepUpGate } from "./StepUpGate";
import { useRefreshModules } from "./useModulePackages.ts";
import type { Grant } from "./module-grant.ts";

export function GrantDialog({
  module,
  grant,
  onClose,
}: {
  module: ModulePackage;
  grant: Grant | null;
  onClose: () => void;
}) {
  const t = useTranslations("modules.grants");
  const common = useTranslations("common");
  const locale = useLanguage();
  const refresh = useRefreshModules();
  const give = useMutation({
    ...grantModulePermissionMutation(),
    meta: { success: t("given"), error: false },
    onSuccess: async () => {
      await refresh();
      onClose();
    },
  });
  const close = (): void => {
    give.reset();
    onClose();
  };

  return (
    <Dialog open={grant !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("confirmTitle", { name: module.name[locale] })}</DialogTitle>
          <DialogDescription>{grant && t(`kinds.${grant.id}.means`)}</DialogDescription>
        </DialogHeader>
        {grant !== null && grant.hosts.length > 0 && (
          <div className="flex flex-col gap-1 text-sm">
            <span>{t("hosts")}</span>
            <p className="bg-surface-warm rounded-small px-3 py-2 font-mono text-xs break-all">
              {grant.hosts.join(", ")}
            </p>
          </div>
        )}
        {give.isError && <StepUpGate error={give.error} onOpened={() => give.reset()} />}
        <DialogFooter>
          <Button variant="ghost" onClick={close}>
            {common("cancel")}
          </Button>
          <Button
            variant="primary"
            loading={give.isPending}
            onClick={() => grant && give.mutate({ path: { slug: module.slug, grant: grant.id } })}
          >
            <Check weight="bold" aria-hidden="true" />
            {t("allow")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

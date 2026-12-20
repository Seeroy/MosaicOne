"use client";

import {
  listModulePackagesOptions,
  type ModulePackage,
  trustModulePackageMutation,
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
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { useToast } from "@/shared/toast/useToast";
import { StepUpGate } from "./StepUpGate";
import { useRefreshModules } from "./useModulePackages";

/** Trusted module code runs inside the hub without isolation */
export function TrustDialog({
  module,
  onClose,
}: {
  module: ModulePackage | null;
  onClose: () => void;
}) {
  const t = useTranslations("modules.trust");
  const common = useTranslations("common");
  const locale = useLocale();
  const refresh = useRefreshModules();
  const { show } = useToast();
  const name = module?.name[locale === "ru" ? "ru" : "en"] ?? "";
  const trust = useMutation({
    ...trustModulePackageMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: async (result) => {
      // with a bot nothing changed yet, so stay open and wait for the Telegram reply
      if (result.confirmation === "telegram") return;
      show(t("done", { name }));
      await refresh();
      onClose();
    },
  });
  const waiting = trust.data?.confirmation === "telegram" && module !== null;
  const watched = useQuery({
    ...listModulePackagesOptions(),
    enabled: waiting,
    refetchInterval: 2000,
  });
  const confirmed =
    waiting &&
    watched.data?.packages.some((item) => item.slug === module.slug && item.trust === "trusted") ===
      true;
  const { reset } = trust;
  useEffect(() => {
    if (!confirmed) return;
    reset();
    show(t("done", { name }));
    void refresh();
    onClose();
  }, [confirmed, reset, refresh, onClose, show, t, name]);

  const needsConfirmation =
    trust.isError && toProblem(trust.error).code === "MODULE_SIGNATURE_UNCONFIRMED";
  const close = (): void => {
    trust.reset();
    onClose();
  };

  return (
    <Dialog open={module !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title", { name })}</DialogTitle>
          <DialogDescription>{t("hint")}</DialogDescription>
        </DialogHeader>
        {trust.isError && <StepUpGate error={trust.error} onOpened={() => trust.reset()} />}
        {waiting && (
          <p role="status" className="bg-surface-warm rounded-control p-3 text-sm">
            {t("waiting")}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={close}>
            {waiting ? t("close") : common("cancel")}
          </Button>
          {!waiting && (
            <Button
              variant={needsConfirmation ? "destructive" : "primary"}
              loading={trust.isPending}
              onClick={() =>
                module &&
                trust.mutate({
                  path: { slug: module.slug },
                  body: { confirmUnsigned: needsConfirmation },
                })
              }
            >
              {needsConfirmation ? t("anyway") : t("submit")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

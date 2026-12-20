"use client";

import {
  type ModulePackage,
  removeModulePackageMutation,
  removeModulePackageWithDataMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Label } from "@mosaic/ui/components/ui/label";
import { useMutation } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { StepUpGate } from "./StepUpGate";
import { useRefreshModules } from "./useModulePackages";

/** Data is kept unless asked, deleting it needs the code */
export function RemoveDialog({
  module,
  onClose,
}: {
  module: ModulePackage | null;
  onClose: () => void;
}) {
  const t = useTranslations("modules.remove");
  const common = useTranslations("common");
  const locale = useLocale();
  const refresh = useRefreshModules();
  const [deleteData, setDeleteData] = useState(false);
  const name = module?.name[locale === "ru" ? "ru" : "en"] ?? "";
  const done = async (): Promise<void> => {
    await refresh();
    close();
  };
  const keep = useMutation({
    ...removeModulePackageMutation(),
    onSuccess: done,
    meta: { success: t("done", { name }), error: false },
  });
  const drop = useMutation({
    ...removeModulePackageWithDataMutation(),
    onSuccess: done,
    meta: { success: t("doneWithData", { name }), error: false },
  });
  const active = deleteData ? drop : keep;

  function close(): void {
    keep.reset();
    drop.reset();
    setDeleteData(false);
    onClose();
  }

  return (
    <Dialog open={module !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title", { name })}</DialogTitle>
          <DialogDescription>{t("hint")}</DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-2">
          <Checkbox
            id="remove-data"
            checked={deleteData}
            onCheckedChange={(checked) => {
              keep.reset();
              drop.reset();
              setDeleteData(checked === true);
            }}
          />
          <div className="flex flex-col gap-1">
            <Label htmlFor="remove-data">{t("deleteData")}</Label>
            <p className="text-muted-foreground text-xs">
              {deleteData ? t("dataGone", { schema: `mod_${module?.slug ?? ""}` }) : t("dataKept")}
            </p>
          </div>
        </div>
        {active.isError && <StepUpGate error={active.error} onOpened={() => active.reset()} />}
        <DialogFooter>
          <Button variant="ghost" onClick={close}>
            {common("cancel")}
          </Button>
          <Button
            variant="destructive"
            loading={active.isPending}
            onClick={() => module && active.mutate({ path: { slug: module.slug } })}
          >
            {deleteData ? t("submitWithData") : t("submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

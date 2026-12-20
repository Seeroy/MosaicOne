"use client";

import {
  disableModulePackageMutation,
  enableModulePackage,
  enableModulePackageMutation,
  listModuleRegistryOptions,
  type ModulePackage,
} from "@mosaic/api-client";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { cn } from "@mosaic/ui/lib/utils";
import { ArrowCircleUp, GearSix, PuzzlePiece, ShieldWarning } from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { moduleIcon } from "@/features/shell/useModuleNav.ts";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import { ModuleDetailsDialog } from "./ModuleDetailsDialog";
import { OfficialBadge } from "./OfficialBadge";
import { useRefreshModules } from "./useModulePackages";
import { ModuleState } from "./ModuleState";

export function ModuleCard({
  module,
  update,
  onUpdate,
  onTrust,
  onRemove,
  onSettings,
}: {
  module: ModulePackage;
  /** the newer version the catalog has */
  update: string | null;
  onSettings: () => void;
  onUpdate: () => void;
  onTrust: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations("modules");
  const locale = useLanguage();
  const [open, setOpen] = useState(false);
  const refresh = useRefreshModules();
  const registry = useQuery(listModuleRegistryOptions());
  const enable = useMutation({
    ...enableModulePackageMutation(),
    onSuccess: refresh,
    meta: OWN_FEEDBACK,
  });
  const offerUndo = useUndoToast();
  const disable = useMutation({
    ...disableModulePackageMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => {
      void refresh();
      offerUndo(t("disabledToast", { name: module.name[locale] }), () =>
        enableModulePackage({ path: { slug: module.slug }, throwOnError: true }),
      );
    },
  });
  const enabled = module.status !== "disabled";
  const switching = enabled ? disable : enable;
  const elevated = module.permissions.filter((permission) => permission.elevated).length;
  const waiting = module.grants.some((grant) => grant.grantedAt === null);
  const tile = registry.data?.modules.find((item) => item.slug === module.slug)?.tile;
  const Mark = tile ? moduleIcon(tile.icon) : PuzzlePiece;
  // close this dialog before opening the next one
  const leave = (next: () => void) => (): void => {
    setOpen(false);
    next();
  };

  return (
    <li className="flex">
      <Card className="min-w-0 flex-1 gap-3 p-4">
        <div className={cn("flex items-center gap-3", !enabled && "opacity-60")}>
          <ModuleTile color={tile?.color ?? module.slug}>
            <Mark weight="duotone" className="size-4" />
          </ModuleTile>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-semibold">{module.name[locale]}</h2>
            <p className="text-meta font-mono text-xs">v{module.version}</p>
          </div>
        </div>
        <p
          className={cn("text-muted-foreground line-clamp-2 text-[13px]", !enabled && "opacity-60")}
        >
          {module.description[locale]}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          <ModuleState status={module.status} />
          {update !== null && (
            <Badge variant="secondary">
              <ArrowCircleUp weight="duotone" aria-hidden="true" />
              {t("catalog.newer", { version: update })}
            </Badge>
          )}
          {module.official && <OfficialBadge />}
          {module.trust === "isolated" && <Badge variant="outline">{t("trust.isolated")}</Badge>}
          {waiting && <Badge variant="outline">{t("grants.waiting")}</Badge>}
          {elevated > 0 && (
            <Badge variant="destructive">
              <ShieldWarning weight="duotone" aria-hidden="true" />
              {t("permissions.elevated")}
            </Badge>
          )}
          {module.signature === "invalid" && (
            <Badge variant="destructive">{t("signature.invalid")}</Badge>
          )}
        </div>
        <div className="border-border flex items-center gap-2 border-t pt-3">
          <Switch
            id={`module-${module.slug}`}
            checked={enabled}
            disabled={switching.isPending}
            onCheckedChange={() => switching.mutate({ path: { slug: module.slug } })}
          />
          <label htmlFor={`module-${module.slug}`} className="text-muted-foreground flex-1 text-sm">
            {enabled ? t("on") : t("off")}
          </label>
          <Button size="sm" onClick={() => setOpen(true)}>
            <GearSix weight="duotone" aria-hidden="true" />
            {t("settingsAction")}
          </Button>
        </div>
        <FailureNotice error={enable.error ?? disable.error} />
      </Card>

      <ModuleDetailsDialog
        module={module}
        update={update}
        open={open}
        onOpenChange={setOpen}
        onSettings={leave(onSettings)}
        onUpdate={leave(onUpdate)}
        onTrust={leave(onTrust)}
        onRemove={leave(onRemove)}
      />
    </li>
  );
}

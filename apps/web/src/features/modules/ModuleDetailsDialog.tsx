"use client";

import type { ModulePackage } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { ArrowCircleUp, GearSix, ShieldCheck, Trash, UploadSimple } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { ModuleFailure } from "./ModuleFailure";
import { ModuleGrants } from "./ModuleGrants";
import { ModuleState } from "./ModuleState";
import { OfficialBadge } from "./OfficialBadge";
import { PermissionRow } from "./PermissionRow";

const SIGNATURE_VARIANT = {
  signed: "secondary",
  unsigned: "outline",
  invalid: "destructive",
} as const satisfies Record<ModulePackage["signature"], "secondary" | "outline" | "destructive">;

/** Everything about one installed package, with what can be done to it */
export function ModuleDetailsDialog({
  module,
  update,
  open,
  onOpenChange,
  onSettings,
  onUpdate,
  onTrust,
  onRemove,
}: {
  module: ModulePackage;
  /** the newer version the catalog has; without one an update comes from a file */
  update: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSettings: () => void;
  onUpdate: () => void;
  onTrust: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations("modules");
  const format = useFormatter();
  const locale = useLanguage();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{module.name[locale]}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <ModuleState status={module.status} />
          <Badge variant="secondary">{t(`trust.${module.trust}`)}</Badge>
          {module.official ? (
            <OfficialBadge />
          ) : (
            <Badge variant={SIGNATURE_VARIANT[module.signature]}>
              {t(`signature.${module.signature}`)}
            </Badge>
          )}
        </div>
        <p className="text-sm">{module.description[locale]}</p>
        <p className="text-muted-foreground text-sm">
          {t("by", { author: module.author })}
          {" · "}
          {t("installed", {
            date: format.dateTime(new Date(module.installedAt), {
              day: "numeric",
              month: "short",
              year: "numeric",
            }),
          })}
        </p>

        <ModuleGrants module={module} />

        {module.status === "error" && module.lastError !== null && (
          <ModuleFailure error={module.lastError} />
        )}

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">
            {t("permissions.title", { count: module.permissions.length })}
          </h3>
          {module.permissions.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("permissions.none")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {module.permissions.map((permission) => (
                <PermissionRow key={permission.id} permission={permission} />
              ))}
            </ul>
          )}
        </section>
        {Object.keys(module.dependencies).length > 0 && (
          <p className="text-muted-foreground text-sm">
            {t("dependsOn", {
              modules: Object.entries(module.dependencies)
                .map(([id, range]) => `${id} ${range}`)
                .join(", "),
            })}
          </p>
        )}
        <p className="text-meta font-mono text-xs break-all">
          {module.moduleId}
          {module.publisherKey !== null &&
            ` · ${t("publisher", { key: module.publisherKey.slice(0, 16) })}`}
        </p>

        <div className="border-border flex flex-wrap gap-2 border-t pt-3">
          {module.configurable && (
            <Button variant="primary" onClick={onSettings}>
              <GearSix weight="duotone" aria-hidden="true" />
              {t("parameters")}
            </Button>
          )}
          <Button onClick={onUpdate}>
            {update === null ? (
              <UploadSimple weight="duotone" aria-hidden="true" />
            ) : (
              <ArrowCircleUp weight="duotone" aria-hidden="true" />
            )}
            {update === null ? t("updateFromFile") : t("catalog.updateTo", { version: update })}
          </Button>
          {module.trust === "isolated" && (
            <Button onClick={onTrust}>
              <ShieldCheck weight="duotone" aria-hidden="true" />
              {t("makeTrusted")}
            </Button>
          )}
          <Button variant="destructive" className="ml-auto" onClick={onRemove}>
            <Trash weight="duotone" aria-hidden="true" />
            {t("removeAction")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

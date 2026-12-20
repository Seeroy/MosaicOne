"use client";

import type { MyModule } from "@mosaic/api-client";
import { switchMyModuleMutation } from "@mosaic/api-client";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { cn } from "@mosaic/ui/lib/utils";
import { GearSix, Lock } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { moduleIcon } from "@/features/shell/useModuleNav.ts";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";

export function MyModuleRow({ module, onSettings }: { module: MyModule; onSettings?: () => void }) {
  const t = useTranslations("modules.mine");
  const locale = useLanguage();
  const queryClient = useQueryClient();
  const change = useMutation({
    ...switchMyModuleMutation(),
    meta: OWN_FEEDBACK,
    // navigation, search, widgets and commands all depend on it
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const Mark = moduleIcon(module.tile.icon);
  const denied = module.state === "denied";
  const on = module.state === "on";
  const name = module.name[locale];

  return (
    <li className="flex">
      <Card className="min-w-0 flex-1 gap-3 p-4">
        <div className={cn("flex items-center gap-3", !on && "opacity-60")}>
          <ModuleTile color={module.tile.color}>
            <Mark weight="duotone" className="size-4" />
          </ModuleTile>
          <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{name}</h2>
        </div>
        <p className={cn("text-muted-foreground line-clamp-2 text-[13px]", !on && "opacity-60")}>
          {module.description[locale]}
        </p>
        <div className="border-border mt-auto flex min-h-11 items-center gap-2 border-t pt-3">
          {denied ? (
            <Badge variant="outline">
              <Lock weight="bold" aria-hidden="true" />
              {t("denied")}
            </Badge>
          ) : (
            <>
              <Switch
                checked={on}
                disabled={change.isPending}
                aria-label={t("toggle", { name })}
                onCheckedChange={(next) =>
                  change.mutate({ path: { slug: module.slug }, body: { on: next } })
                }
              />
              <span className="text-muted-foreground text-[13px]">{t(on ? "on" : "off")}</span>
              {on && onSettings && (
                <Button variant="ghost" size="sm" className="ml-auto" onClick={onSettings}>
                  <GearSix weight="duotone" aria-hidden="true" />
                  {t("settings")}
                </Button>
              )}
            </>
          )}
        </div>
        <FailureNotice error={change.error} />
      </Card>
    </li>
  );
}

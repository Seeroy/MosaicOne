"use client";

import type { ModulePackage } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { cn } from "@mosaic/ui/lib/utils";
import { Plus, ShieldWarning } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { usePermissionWording } from "./usePermissionWording.ts";

/** One right in plain words with everything it covers; `added` marks what an update asks for anew */
export function PermissionRow({
  permission,
  added = false,
}: {
  permission: ModulePackage["permissions"][number];
  added?: boolean;
}) {
  const t = useTranslations("modules.permissions");
  const wording = usePermissionWording()(permission);
  return (
    <li
      className={cn(
        "rounded-small flex flex-col gap-1 text-sm",
        added && "bg-accent-soft -mx-2 px-2 py-1.5",
      )}
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{wording.title}</span>
        {added && (
          <Badge variant="secondary">
            <Plus weight="bold" aria-hidden="true" />
            {t("added")}
          </Badge>
        )}
        {permission.elevated && (
          <Badge variant="destructive">
            <ShieldWarning weight="duotone" aria-hidden="true" />
            {t("elevated")}
          </Badge>
        )}
      </p>
      {wording.detail !== "" && <p className="text-muted-foreground">{wording.detail}</p>}
      {wording.scope.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label={t("scope")}>
          {wording.scope.map((item) => (
            <li
              key={item}
              className="bg-surface-warm rounded-small px-1.5 py-0.5 font-mono text-xs break-all"
            >
              {item}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

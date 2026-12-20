"use client";

import type { AiRole } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import type { Icon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type RoleKey, standInOf } from "./roles.ts";

/** A column on a wide screen, a strip that scrolls sideways on a narrow one */
export function RoleList({
  roles,
  assigned,
  chosen,
  onChoose,
}: {
  roles: ReadonlyArray<{ key: RoleKey; icon: Icon }>;
  assigned: readonly AiRole[];
  chosen: RoleKey;
  onChoose: (role: RoleKey) => void;
}) {
  const t = useTranslations("aiSettings.roles");
  return (
    <nav
      aria-label={t("title")}
      className="border-border bg-surface-warm flex shrink-0 gap-1 overflow-x-auto border-b p-2 md:w-72 md:flex-col md:border-r md:border-b-0"
    >
      {roles.map(({ key, icon: IconComponent }) => {
        const model = assigned.find((current) => current.role === key)?.model;
        return (
          <button
            key={key}
            type="button"
            aria-current={key === chosen ? "true" : undefined}
            onClick={() => onChoose(key)}
            className={cn(
              "rounded-control focus-visible:ring-ring flex shrink-0 cursor-pointer items-center gap-3 px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset md:py-2.5",
              key === chosen ? "bg-surface-solid shadow-sm" : "hover:bg-surface-solid/60",
            )}
          >
            <IconComponent
              weight="duotone"
              className={cn(
                "size-5 shrink-0",
                key === chosen ? "text-accent-text" : "text-muted-foreground",
              )}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium whitespace-nowrap">
                {t(`name.${key}`)}
              </span>
              <span
                className={cn(
                  "text-muted-foreground hidden truncate text-xs md:block",
                  model !== undefined && "font-mono",
                )}
              >
                {model ?? t(`standIn.${standInOf(key, assigned)}`)}
              </span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}

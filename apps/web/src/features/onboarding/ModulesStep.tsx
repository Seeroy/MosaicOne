"use client";

import { listModuleRegistryOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";

export function ModulesStep() {
  const t = useTranslations("onboarding.modules");
  const locale = useLocale();
  const modules = useQuery(listModuleRegistryOptions());
  const rows = modules.data?.modules ?? [];
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">{t("text")}</p>
      {rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("none")}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {rows.map((item) => (
            <li
              key={item.slug}
              className="bg-surface-solid flex items-center justify-between rounded-control px-4 py-3 text-sm shadow-sm ring-1 ring-border"
            >
              <span className="font-medium">{item.name[locale === "en" ? "en" : "ru"]}</span>
              <span className="text-meta font-mono text-xs">{item.version}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted-foreground text-xs">{t("more")}</p>
    </div>
  );
}

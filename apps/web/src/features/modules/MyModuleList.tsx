"use client";

import {
  listModulePackagesOptions,
  listMyModulesOptions,
  type ModulePackage,
} from "@mosaic/api-client";
import { PuzzlePiece } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { MyModuleRow } from "./MyModuleRow";

/** The packages of the hub as one account has them: its own switch over what it was given */
export function MyModuleList({ onSettings }: { onSettings: (slug: string) => void }) {
  const t = useTranslations("modules");
  const mine = useQuery(listMyModulesOptions());
  const packages = useQuery(listModulePackagesOptions());
  const items = mine.data?.modules ?? [];
  const configurable = (slug: string): ModulePackage | undefined =>
    packages.data?.packages.find((item) => item.slug === slug && item.configurable);

  return (
    <>
      <FailureNotice error={mine.error} />
      {!mine.isPending && items.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-14 text-center text-sm">
          <PuzzlePiece weight="duotone" className="size-8" aria-hidden="true" />
          <p className="text-foreground font-medium">{t("empty")}</p>
          <p>{t("emptyHintOwn")}</p>
        </div>
      )}
      <ul
        className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]"
        aria-label={t("title")}
      >
        {items.map((module) => (
          <MyModuleRow
            key={module.slug}
            module={module}
            {...(configurable(module.slug) && { onSettings: () => onSettings(module.slug) })}
          />
        ))}
      </ul>
    </>
  );
}

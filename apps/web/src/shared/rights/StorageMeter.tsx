"use client";

import type { AccountStorage } from "@mosaic/api-client";
import { HardDrives } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { formatBytes } from "@/features/artifacts/artifact-meta.ts";
import { UsageMeter } from "./UsageMeter";

/** everything an account keeps against its room, and what it is made of */
export function StorageMeter({ storage, quota }: { storage: AccountStorage; quota: number }) {
  const t = useTranslations("rights.usage");
  const locale = useLocale();
  const size = (bytes: number): string => formatBytes(bytes, locale);
  const parts = t("parts", {
    files: size(storage.files),
    memory: size(storage.memory),
    modules: size(storage.moduleData + storage.moduleState),
  });
  const full = storage.totalBytes >= quota;
  return (
    <UsageMeter
      icon={HardDrives}
      title={t("storage")}
      amount={t("of", { used: size(storage.totalBytes), limit: size(quota) })}
      used={storage.totalBytes}
      limit={quota}
      note={full ? `${t("storageFull")} ${parts}` : parts}
    />
  );
}

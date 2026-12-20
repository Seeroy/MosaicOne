"use client";

import type { ManagedAccount } from "@mosaic/api-client";
import { ChatCircle, ChatsCircle, Files, HardDrives, ListChecks } from "@phosphor-icons/react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatBytes } from "@/features/artifacts/artifact-meta.ts";
import { AccountFigure } from "./AccountFigure";

export function AccountVolume({ volume }: { volume: ManagedAccount["volume"] }) {
  const t = useTranslations("users.accounts.volume");
  const format = useFormatter();
  const locale = useLocale();
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
      <AccountFigure icon={ChatsCircle} label={t("chats")} value={format.number(volume.chats)} />
      <AccountFigure
        icon={ChatCircle}
        label={t("messages")}
        value={format.number(volume.messages)}
      />
      <AccountFigure icon={Files} label={t("files")} value={format.number(volume.files)} />
      <AccountFigure
        icon={HardDrives}
        label={t("storage")}
        value={formatBytes(volume.storageBytes, locale)}
      />
      <AccountFigure icon={ListChecks} label={t("jobs")} value={format.number(volume.jobs)} />
    </dl>
  );
}

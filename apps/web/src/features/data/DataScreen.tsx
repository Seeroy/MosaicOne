"use client";

import { useTranslations } from "next-intl";
import { DeleteAccountCard } from "@/features/account/DeleteAccountCard";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { DeleteDataCard } from "./DeleteDataCard";
import { ExportPanel } from "./ExportPanel";
import { SettingsArchivePanel } from "./SettingsArchivePanel";

/** Export and wipe both need a fresh 2FA code */
export function DataScreen() {
  const t = useTranslations("data");
  return (
    <SettingsPage subtitle={t("subtitle")}>
      <ExportPanel />
      <SettingsArchivePanel />
      <DeleteDataCard />
      <DeleteAccountCard />
    </SettingsPage>
  );
}

"use client";

import { useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { ErrorLogs } from "./ErrorLogs";

export function LogsScreen() {
  const t = useTranslations("logs");
  return (
    <SettingsPage subtitle={t("subtitle")}>
      <ErrorLogs />
    </SettingsPage>
  );
}

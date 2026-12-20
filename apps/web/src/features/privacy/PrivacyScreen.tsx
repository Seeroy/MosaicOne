"use client";

import { useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { StatisticsChoice } from "./StatisticsChoice";

export function PrivacyScreen() {
  const t = useTranslations("privacy");
  return (
    <SettingsPage subtitle={t("subtitle")}>
      <StatisticsChoice />
    </SettingsPage>
  );
}

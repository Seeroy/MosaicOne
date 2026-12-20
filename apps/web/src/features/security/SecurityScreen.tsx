"use client";

import { useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { SessionsPanel } from "./SessionsPanel";
import { TotpPanel } from "./TotpPanel";

export function SecurityScreen() {
  const t = useTranslations("security");
  return (
    <SettingsPage subtitle={t("subtitle")}>
      <div className="bg-surface-solid rounded-card p-5 shadow-sm ring-1 ring-border">
        <TotpPanel />
      </div>
      <SessionsPanel />
    </SettingsPage>
  );
}

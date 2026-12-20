"use client";

import { useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";
import { BehaviourPanel } from "./BehaviourPanel";
import { OwnBotPanel } from "./OwnBotPanel";
import { TelegramAdminPanels } from "./TelegramAdminPanels";

export function TelegramSettingsScreen() {
  const t = useTranslations("telegramSettings");
  const administrator = useIsAdministrator();

  return (
    <SettingsPage subtitle={t(administrator === false ? "own.subtitle" : "subtitle")}>
      {administrator === true && <TelegramAdminPanels />}
      {administrator === false && (
        <>
          <OwnBotPanel />
          <BehaviourPanel />
        </>
      )}
    </SettingsPage>
  );
}

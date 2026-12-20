"use client";

import { useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { SkillList } from "./SkillList";
import { useExtensions } from "./useExtensions.ts";

export function SkillsScreen() {
  const t = useTranslations("extensions");
  const list = useExtensions();
  return (
    <SettingsPage subtitle={t("skillsSubtitle")}>
      <FailureNotice error={list.error} />
      <SkillList skills={list.data?.skills ?? []} loaded={list.data !== undefined} />
    </SettingsPage>
  );
}

"use client";

import { getAboutOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { HubCard } from "./HubCard";
import { ReleaseTimeline } from "./ReleaseTimeline";
import { WizardRestart } from "./WizardRestart";

export function AboutScreen() {
  const t = useTranslations("about");
  const about = useQuery(getAboutOptions());
  const administrator = useIsAdministrator() === true;
  return (
    <SettingsPage subtitle={t("subtitle")}>
      <FailureNotice error={about.error} />
      {about.data && (
        <>
          <HubCard about={about.data} />
          {administrator && <WizardRestart />}
          <ReleaseTimeline about={about.data} />
        </>
      )}
    </SettingsPage>
  );
}

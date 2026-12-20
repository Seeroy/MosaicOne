"use client";

import { useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { ServerList } from "./ServerList";
import { SignInNotice } from "./SignInNotice";
import { useExtensions } from "./useExtensions.ts";

export function ServersScreen({ signIn }: { signIn: "done" | "failed" | null }) {
  const t = useTranslations("extensions");
  const list = useExtensions();
  return (
    <SettingsPage subtitle={t("subtitle")}>
      {signIn !== null && <SignInNotice outcome={signIn} />}
      <FailureNotice error={list.error} />
      <ServerList servers={list.data?.servers ?? []} loaded={list.data !== undefined} />
    </SettingsPage>
  );
}

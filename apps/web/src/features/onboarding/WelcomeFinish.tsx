"use client";

import {
  getProfileOptions,
  getSecurityStatusOptions,
  listAiProvidersOptions,
  listModuleRegistryOptions,
} from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FinishView } from "./FinishView.tsx";

export function WelcomeFinish({ onOpen, pending }: { onOpen: () => void; pending: boolean }) {
  const t = useTranslations("onboarding.finish");
  const profile = useQuery(getProfileOptions());
  const security = useQuery(getSecurityStatusOptions());
  const providers = useQuery(listAiProvidersOptions());
  const modules = useQuery(listModuleRegistryOptions());
  const rows = [
    {
      label: t("language"),
      value: profile.data
        ? `${profile.data.language.toUpperCase()} · ${profile.data.timezone}`
        : "...",
    },
    { label: t("totp"), value: security.data?.totpEnabled ? t("on") : t("off") },
    { label: t("ai"), value: String(providers.data?.providers.length ?? 0) },
    { label: t("modules"), value: String(modules.data?.modules.length ?? 0) },
  ];
  return <FinishView rows={rows} onOpen={onOpen} pending={pending} />;
}

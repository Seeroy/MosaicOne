"use client";

import { getAccountOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { TelegramLogo } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { TourRestartSection } from "@/features/tour/TourRestartSection";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { PersonCard } from "./PersonCard";
import { ProfileCard } from "./ProfileCard";
import { AccountRow } from "./AccountRow";
import { MyLimitsCard } from "./MyLimitsCard";
import { MyRightsCard } from "./MyRightsCard";

export function AccountScreen() {
  const t = useTranslations("account");
  const format = useFormatter();
  const account = useQuery(getAccountOptions());

  return (
    <SettingsPage subtitle={t("subtitle")}>
      <FailureNotice error={account.error} />
      <PersonCard />
      <ProfileCard />
      <MyRightsCard />
      <MyLimitsCard />
      <TourRestartSection />
      <section
        aria-labelledby="signin-title"
        className="bg-surface-solid rounded-card flex flex-col gap-4 p-5 shadow-sm ring-1 ring-border"
      >
        <h2 id="signin-title" className="text-lg font-semibold">
          {t("signIn.title")}
        </h2>
        <AccountRow
          icon={TelegramLogo}
          title={t("signIn.telegram")}
          text={
            account.data
              ? t("signIn.telegramText", {
                  id: account.data.telegramId,
                  date: format.dateTime(new Date(account.data.since), { dateStyle: "long" }),
                })
              : t("loading")
          }
        >
          {account.data && <Badge variant="outline">{t(`role.${account.data.role}`)}</Badge>}
          {account.data && (
            <Badge variant={account.data.bot ? "secondary" : "outline"}>
              {account.data.bot ? t("signIn.on") : t("signIn.off")}
            </Badge>
          )}
        </AccountRow>
        {account.data?.bot === false && (
          <p className="text-muted-foreground text-[13px]">{t("signIn.offText")}</p>
        )}
      </section>
    </SettingsPage>
  );
}

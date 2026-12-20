"use client";

import { getAccountOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { TelegramLogo } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Panel } from "./Panel";

/** The bot belongs to the installation; a person only needs to know it is there */
export function OwnBotPanel() {
  const t = useTranslations("telegramSettings.own");
  const account = useQuery(getAccountOptions());
  return (
    <Panel
      id="own-bot-title"
      icon={TelegramLogo}
      title={t("title")}
      tour="telegram-bot"
      aside={
        account.data && (
          <Badge variant={account.data.bot ? "secondary" : "outline"}>
            {t(account.data.bot ? "on" : "off")}
          </Badge>
        )
      }
    >
      <p className="text-muted-foreground text-sm">
        {t("text", { id: account.data?.telegramId ?? "..." })}
      </p>
    </Panel>
  );
}

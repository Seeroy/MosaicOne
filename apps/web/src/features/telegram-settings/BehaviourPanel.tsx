"use client";

import {
  type TelegramConnection,
  getTelegramSettingsOptions,
  setTelegramSettingsMutation,
  getTelegramSettingsQueryKey,
} from "@mosaic/api-client";
import { SettingRow } from "@mosaic/ui/components/setting-row";
import { ChatCircleDots, Coins, SquaresFour } from "@phosphor-icons/react";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { CommandList } from "./CommandList";
import { Panel } from "./Panel";
import { ELSEWHERE } from "./elsewhere.ts";

export function BehaviourPanel({
  commands,
}: {
  /** read together with the bot, so only the administrator has the list */
  commands?: TelegramConnection["commands"];
}) {
  const t = useTranslations("telegramSettings.behaviour");
  const queryClient = useQueryClient();
  const settings = useQuery(getTelegramSettingsOptions());
  const change = useMutation({
    ...setTelegramSettingsMutation(),
    meta: QUIET_SUCCESS,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: getTelegramSettingsQueryKey() }),
  });

  return (
    <Panel id="behaviour-title" icon={ChatCircleDots} title={t("title")}>
      <SettingRow
        icon={SquaresFour}
        title={t("widgets.enable")}
        description={t("widgets.text")}
        checked={settings.data?.widgets ?? false}
        disabled={!settings.data || change.isPending}
        onCheckedChange={(checked) => change.mutate({ body: { widgets: checked } })}
      />
      <SettingRow
        icon={Coins}
        title={t("usage.enable")}
        description={t("usage.text")}
        checked={settings.data?.usage ?? false}
        disabled={!settings.data || change.isPending}
        onCheckedChange={(checked) => change.mutate({ body: { usage: checked } })}
      />

      {commands && <CommandList commands={commands} />}

      <p className="text-muted-foreground text-sm">{t("confirmations")}</p>
      <p className="text-muted-foreground text-sm">{t("language")}</p>
      <ul className="flex flex-col gap-1">
        {ELSEWHERE.map((link) => (
          <li key={link.key}>
            <Link
              href={link.href}
              className="text-accent-text text-sm underline-offset-4 hover:underline"
            >
              {t(`elsewhere.${link.key}`)}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

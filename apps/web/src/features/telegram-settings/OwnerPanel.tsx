"use client";

import { FailureNotice } from "@/shared/errors/FailureNotice";
import {
  listTelegramStrangersOptions,
  clearTelegramStrangersMutation,
  listTelegramStrangersQueryKey,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { UserCircle, UsersThree, Trash } from "@phosphor-icons/react";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { useTranslations, useFormatter } from "next-intl";
import { Panel } from "./Panel";

export function OwnerPanel({ telegramId }: { telegramId: string }) {
  const t = useTranslations("telegramSettings.owner");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const strangers = useQuery(listTelegramStrangersOptions());
  const clear = useMutation({
    ...clearTelegramStrangersMutation(),
    meta: { success: t("strangers.cleared"), error: false },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listTelegramStrangersQueryKey() }),
  });
  const items = strangers.data?.items ?? [];
  const error = strangers.error ?? clear.error;

  return (
    <>
      <Panel id="owner-title" icon={UserCircle} title={t("title")}>
        <p className="text-sm">
          {t("linked")} <span className="font-mono">{telegramId}</span>
        </p>
        <p className="text-muted-foreground text-xs">{t("hint")}</p>
      </Panel>
      <Panel
        id="strangers-title"
        icon={UsersThree}
        title={t("strangers.title")}
        aside={
          items.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              loading={clear.isPending}
              onClick={() => clear.mutate({})}
            >
              <Trash weight="bold" aria-hidden="true" />
              {t("strangers.clear")}
            </Button>
          )
        }
      >
        <p className="text-muted-foreground text-sm">{t("strangers.text")}</p>
        <FailureNotice error={error} />
        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("strangers.empty")}</p>
        ) : (
          <ul className="divide-border flex flex-col divide-y">
            {items.map((item) => (
              <li key={item.telegramId} className="flex flex-col py-2">
                <span className="text-sm font-medium">
                  {item.name || t("strangers.noName")}
                  {item.username && <span className="text-meta"> @{item.username}</span>}
                </span>
                <span className="text-meta font-mono text-xs">
                  {[
                    `id ${item.telegramId}`,
                    t("strangers.attempts", { count: item.attempts }),
                    format.dateTime(new Date(item.lastSeenAt), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }),
                  ].join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

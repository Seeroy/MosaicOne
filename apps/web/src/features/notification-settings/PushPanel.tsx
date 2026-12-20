"use client";

import {
  getPushStateOptions,
  getPushStateQueryKey,
  removePushSubscriptionMutation,
  subscribePushMutation,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { BellRinging, Desktop, DeviceMobile, Check, Trash } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { describeDevice, isPhone } from "@/features/security/device";
import { Panel } from "@/features/telegram-settings/Panel";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toastStore } from "@/shared/toast/toast-store";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useMiniApp } from "@/shared/telegram/useMiniApp";
import { pushSupported, subscribeBrowser, unsubscribeBrowser } from "./browser-push.ts";
import { useInBrowser } from "@/shared/hooks/useInBrowser";

/** Delivers critical notifications when Telegram cannot */
export function PushPanel() {
  const t = useTranslations("notificationSettings.push");
  const format = useFormatter();
  const miniApp = useMiniApp();
  const queryClient = useQueryClient();
  // unknown on the server, so the first render offers nothing
  const supported = useInBrowser() && pushSupported() && miniApp === null;
  const state = useQuery(getPushStateOptions());
  const refresh = () => queryClient.invalidateQueries({ queryKey: getPushStateQueryKey() });
  const save = useMutation({ ...subscribePushMutation(), onSuccess: refresh, meta: OWN_FEEDBACK });
  const remove = useMutation({
    ...removePushSubscriptionMutation(),
    onSuccess: refresh,
    meta: { success: t("removed"), error: false },
  });
  const enable = useMutation({
    mutationFn: async (publicKey: string) => {
      const made = await subscribeBrowser(publicKey);
      if (made.kind === "subscribed")
        await save.mutateAsync({ body: { endpoint: made.endpoint, keys: made.keys } });
      return made.kind;
    },
    onSuccess: (kind) => {
      if (kind === "subscribed") toastStore.show(t("enabled"));
    },
    meta: OWN_FEEDBACK,
  });
  const devices = state.data?.devices ?? [];
  const here = devices.some((device) => device.current);
  const error = state.error ?? save.error ?? remove.error;

  return (
    <Panel id="push-title" icon={BellRinging} title={t("title")}>
      <p className="text-muted-foreground text-sm">{t("text")}</p>
      <FailureNotice error={error} />
      {!supported ? (
        <p className="text-muted-foreground text-sm">{t("unsupported")}</p>
      ) : (
        !here && (
          <Button
            className="self-start"
            disabled={!state.data}
            loading={enable.isPending}
            onClick={() => state.data && enable.mutate(state.data.publicKey)}
          >
            <Check weight="bold" aria-hidden="true" />
            {t("enable")}
          </Button>
        )
      )}
      {enable.data === "denied" && (
        <p role="alert" className="text-sm">
          {t("denied")}
        </p>
      )}
      {enable.isError && !save.isError && (
        <p role="alert" className="text-sm">
          {t("failed")}
        </p>
      )}
      {devices.length > 0 && (
        <ul className="divide-border flex flex-col divide-y">
          {devices.map((device) => {
            const Icon = isPhone(device.userAgent) ? DeviceMobile : Desktop;
            return (
              <li key={device.id} className="flex items-center gap-3 py-3">
                <span className="bg-accent-soft text-accent-text rounded-control grid size-10 shrink-0 place-items-center">
                  <Icon weight="duotone" className="size-5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {describeDevice(device.userAgent) ?? t("unknown")}
                    {device.current && <Badge variant="secondary">{t("current")}</Badge>}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {t("added", {
                      when: format.dateTime(new Date(device.createdAt), { dateStyle: "medium" }),
                    })}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  loading={remove.isPending && remove.variables?.path.id === device.id}
                  onClick={() =>
                    remove.mutate(
                      { path: { id: device.id } },
                      { onSuccess: () => void (device.current && unsubscribeBrowser()) },
                    )
                  }
                >
                  <Trash weight="bold" aria-hidden="true" />
                  {t("remove")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

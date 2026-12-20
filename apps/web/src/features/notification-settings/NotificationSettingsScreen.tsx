"use client";

import { Check, Play, X } from "@phosphor-icons/react";
import {
  getNotificationSettingsOptions,
  getNotificationSettingsQueryKey,
  setNotificationFocusMutation,
  setNotificationSettingsMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { PageSection } from "@mosaic/ui/components/page-section";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { INLINE_ERROR, QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { PushPanel } from "./PushPanel";

const FOCUS_MINUTES = [30, 60, 120] as const;

/** Critical messages get through quiet hours and focus */
export function NotificationSettingsScreen() {
  const t = useTranslations("notificationSettings");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const settings = useQuery(getNotificationSettingsOptions());
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: getNotificationSettingsQueryKey() });
  const save = useMutation({
    ...setNotificationSettingsMutation(),
    onSuccess: refresh,
    meta: INLINE_ERROR,
  });
  const focus = useMutation({
    ...setNotificationFocusMutation(),
    onSuccess: refresh,
    meta: QUIET_SUCCESS,
  });
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);

  const data = settings.data;
  const value = {
    quietEnabled: enabled ?? data?.quietEnabled ?? false,
    quietFrom: from ?? data?.quietFrom ?? "22:00",
    quietTo: to ?? data?.quietTo ?? "08:00",
  };
  const focusUntil = data?.focusUntil ? new Date(data.focusUntil) : null;

  return (
    <SettingsPage subtitle={t("subtitle")}>
      <FailureNotice error={settings.error} />

      <section className="flex flex-col gap-4" aria-labelledby="quiet-title">
        <h2 id="quiet-title" className="text-lg font-semibold">
          {t("quiet.title")}
        </h2>
        <div className="flex items-center gap-2">
          <Checkbox
            id="quiet-on"
            checked={value.quietEnabled}
            onCheckedChange={(checked) => setEnabled(checked === true)}
          />
          <Label htmlFor="quiet-on">{t("quiet.enable")}</Label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quiet-from">{t("quiet.from")}</Label>
            <Input
              id="quiet-from"
              type="time"
              className="w-32 font-mono"
              value={value.quietFrom}
              onChange={(event) => setFrom(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quiet-to">{t("quiet.to")}</Label>
            <Input
              id="quiet-to"
              type="time"
              className="w-32 font-mono"
              value={value.quietTo}
              onChange={(event) => setTo(event.target.value)}
            />
          </div>
        </div>
        <p className="text-muted-foreground text-xs">{t("quiet.hint")}</p>
        <FailureNotice error={save.error} />
        <Button
          className="self-start"
          loading={save.isPending}
          onClick={() => save.mutate({ body: value })}
        >
          <Check weight="bold" aria-hidden="true" />
          {t("save")}
        </Button>
      </section>

      <PageSection title={t("widgets.title")}>
        <p className="text-muted-foreground text-sm">{t("widgets.moved")}</p>
        <Link
          href="/settings/telegram"
          className="text-accent-text self-start text-sm underline-offset-4 hover:underline"
        >
          {t("widgets.open")}
        </Link>
      </PageSection>

      <PushPanel />

      <PageSection id="focus" title={t("focus.title")}>
        <p className="text-muted-foreground text-sm">{t("focus.text")}</p>
        {focusUntil ? (
          <div className="flex items-center gap-3">
            <p className="text-sm" role="status">
              {t("focus.until", {
                time: format.dateTime(focusUntil, { hour: "2-digit", minute: "2-digit" }),
              })}
            </p>
            <Button
              variant="outline"
              size="sm"
              loading={focus.isPending}
              onClick={() => focus.mutate({ body: { minutes: null } })}
            >
              <X weight="bold" aria-hidden="true" />
              {t("focus.end")}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {FOCUS_MINUTES.map((minutes) => (
              <Button
                key={minutes}
                variant="outline"
                size="sm"
                loading={focus.isPending}
                onClick={() => focus.mutate({ body: { minutes } })}
              >
                <Play weight="bold" aria-hidden="true" />
                {t("focus.start", { minutes })}
              </Button>
            ))}
          </div>
        )}
      </PageSection>
    </SettingsPage>
  );
}

"use client";

import {
  type AskSettings,
  type AskSettingsBody,
  getAskSettingsOptions,
  getAskSettingsQueryKey,
  schemas,
  setAskSettingsMutation,
} from "@mosaic/api-client";
import { ListCard } from "@mosaic/ui/components/list-card";
import { PageSection } from "@mosaic/ui/components/page-section";
import { SettingLine } from "@mosaic/ui/components/setting-line";
import { SwitchLine } from "@mosaic/ui/components/switch-line";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  ArrowBendDownRight,
  ArrowCounterClockwise,
  BellSlash,
  ChatCircleDots,
  Clock,
  Hash,
  Lightbulb,
  MoonStars,
  Question,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { AutosaveInput } from "@/shared/forms/AutosaveInput";
import { AskModules } from "./AskModules";

const PARTS = [
  { key: "followUps", icon: ArrowBendDownRight },
  { key: "missing", icon: Question },
  { key: "hints", icon: Lightbulb },
  { key: "evening", icon: MoonStars },
] as const;

const MAX_PER_DAY = 20;

const fitsLimit = (typed: string): boolean => {
  const limit = Number(typed);
  return typed !== "" && Number.isInteger(limit) && limit >= 0 && limit <= MAX_PER_DAY;
};

/** What the hub asks and offers without being asked first */
export function InitiativeSection() {
  const t = useTranslations("askSettings");
  const queryClient = useQueryClient();
  const query = useQuery(getAskSettingsOptions());
  const save = useMutation({
    ...setAskSettingsMutation(),
    onSuccess: (saved) => queryClient.setQueryData(getAskSettingsQueryKey(), saved),
    // one after another, or a slower early answer would undo a later choice
    scope: { id: "asks" },
    meta: QUIET_SUCCESS,
  });
  if (!query.data) return <FailureNotice error={query.error} />;
  const shown: AskSettings = { ...query.data, ...(save.isPending && save.variables.body) };
  const change = (next: Partial<AskSettingsBody>): void =>
    // parse drops fields that exist only in the api response
    save.mutate({ body: schemas.zAskSettingsBody.parse({ ...shown, ...next }) });

  return (
    <PageSection id="initiative" title={t("title")} hint={t("subtitle")}>
      <ListCard>
        <SwitchLine
          icon={ChatCircleDots}
          title={t("enabled")}
          note={t("enabledHint")}
          checked={shown.enabled}
          onChange={(enabled) => change({ enabled })}
        />
        {shown.enabled && (
          <>
            {PARTS.map(({ key, icon }) => (
              <SwitchLine
                key={key}
                icon={icon}
                title={t(`${key}.title`)}
                note={t(`${key}.hint`)}
                checked={shown[key]}
                onChange={(checked) => change({ [key]: checked })}
              />
            ))}
            {shown.evening && (
              <SettingLine icon={Clock} title={t("eveningTime")} htmlFor="asks-time">
                <AutosaveInput
                  id="asks-time"
                  type="time"
                  className="w-32 font-mono"
                  value={shown.eveningTime}
                  fits={(typed) => typed !== ""}
                  onSave={(eveningTime) => change({ eveningTime })}
                />
              </SettingLine>
            )}
            <SettingLine
              icon={Hash}
              title={t("dailyLimit")}
              note={t("quietHint")}
              htmlFor="asks-limit"
            >
              <AutosaveInput
                id="asks-limit"
                inputMode="numeric"
                className="w-24 font-mono"
                value={String(shown.dailyLimit)}
                fits={fitsLimit}
                onSave={(typed) => change({ dailyLimit: Number(typed) })}
              />
            </SettingLine>
            <AskModules
              modules={shown.modules}
              muted={shown.mutedModules}
              onMuted={(mutedModules) => change({ mutedModules })}
            />
            {shown.muted.map((item) => (
              <SettingLine key={item.key} icon={BellSlash} title={item.title} note={t("muted")}>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    change({ mutedKeys: shown.mutedKeys.filter((key) => key !== item.key) })
                  }
                >
                  <ArrowCounterClockwise weight="bold" aria-hidden="true" />
                  {t("restore")}
                </Button>
              </SettingLine>
            ))}
          </>
        )}
      </ListCard>
      <Link
        href="/settings/notifications"
        className="text-accent-text self-start text-sm underline-offset-4 hover:underline"
      >
        {t("quietLink")}
      </Link>
    </PageSection>
  );
}

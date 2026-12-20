"use client";

import {
  Globe,
  Moon,
  MoonStars,
  Sun,
  GlobeSimple,
  Monitor,
  Translate,
} from "@phosphor-icons/react";
import {
  getNotificationSettingsOptions,
  getNotificationSettingsQueryKey,
  getProfileOptions,
  getProfileQueryKey,
  setNotificationSettingsMutation,
  setProfileMutation,
} from "@mosaic/api-client";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Segmented } from "@mosaic/ui/components/segmented";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { StepBlock } from "./StepBlock";

export function LookStep() {
  const t = useTranslations("onboarding.look");
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();
  const profile = useQuery(getProfileOptions());
  const save = useMutation({
    ...setProfileMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: getProfileQueryKey() }),
  });
  const quiet = useQuery(getNotificationSettingsOptions());
  const saveQuiet = useMutation({
    ...setNotificationSettingsMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: getNotificationSettingsQueryKey() }),
  });
  const [zone, setZone] = useState<string | null>(null);
  const language = profile.data?.language ?? "ru";
  const timezone = zone ?? profile.data?.timezone ?? "";
  const zones =
    typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  const quietValue = {
    quietEnabled: quiet.data?.quietEnabled ?? false,
    quietFrom: quiet.data?.quietFrom ?? "22:00",
    quietTo: quiet.data?.quietTo ?? "08:00",
  };

  return (
    <div className="flex flex-col gap-6">
      <StepBlock
        icon={<Sun weight="duotone" className="size-5" />}
        title={t("theme")}
        text={t("themeText")}
      >
        <Segmented
          label={t("theme")}
          value={theme === "light" || theme === "dark" ? theme : "system"}
          onChange={setTheme}
          options={[
            { value: "system", icon: Monitor, label: t("system") },
            { value: "dark", icon: Moon, label: t("dark") },
            { value: "light", icon: Sun, label: t("light") },
          ]}
        />
      </StepBlock>
      <StepBlock
        icon={<Globe weight="duotone" className="size-5" />}
        title={t("language")}
        text={t("languageText")}
      >
        <Segmented
          label={t("language")}
          value={language}
          onChange={(value) =>
            save.mutate({
              body: {
                language: value,
                timezone: timezone || (profile.data?.timezone ?? "Europe/Moscow"),
              },
            })
          }
          options={[
            { value: "ru", icon: Translate, label: "Русский" },
            { value: "en", icon: GlobeSimple, label: "English" },
          ]}
        />
      </StepBlock>
      <StepBlock
        icon={<MoonStars weight="duotone" className="size-5" />}
        title={t("zone")}
        text={t("zoneText")}
      >
        <Input
          list="zones"
          value={timezone}
          onChange={(event) => setZone(event.target.value)}
          onBlur={() => {
            if (zone && zone !== profile.data?.timezone && zones.includes(zone))
              save.mutate({ body: { language, timezone: zone } });
          }}
          className="max-w-xs"
          aria-label={t("zone")}
          autoComplete="off"
        />
        <datalist id="zones">
          {zones.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </StepBlock>
      <StepBlock
        icon={<Moon weight="duotone" className="size-5" />}
        title={t("quiet")}
        text={t("quietText")}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Checkbox
              id="wiz-quiet"
              checked={quietValue.quietEnabled}
              onCheckedChange={(checked) =>
                saveQuiet.mutate({ body: { ...quietValue, quietEnabled: checked === true } })
              }
            />
            <Label htmlFor="wiz-quiet">{t("quietEnable")}</Label>
          </div>
          <Input
            type="time"
            aria-label={t("from")}
            className="w-28 font-mono"
            value={quietValue.quietFrom}
            onChange={(event) =>
              saveQuiet.mutate({ body: { ...quietValue, quietFrom: event.target.value } })
            }
          />
          <Input
            type="time"
            aria-label={t("to")}
            className="w-28 font-mono"
            value={quietValue.quietTo}
            onChange={(event) =>
              saveQuiet.mutate({ body: { ...quietValue, quietTo: event.target.value } })
            }
          />
        </div>
      </StepBlock>
      <FailureNotice error={save.error ?? saveQuiet.error} />
    </div>
  );
}

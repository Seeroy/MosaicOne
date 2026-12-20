"use client";

import { GlobeSimple, Monitor, Moon, Sun, Translate, Check } from "@phosphor-icons/react";
import { getProfileOptions, getProfileQueryKey, setProfileMutation } from "@mosaic/api-client";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { type FormEvent, useId, useState } from "react";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useInBrowser } from "@/shared/hooks/useInBrowser";

/** Language and time zone live on the server, the theme in the browser */
export function ProfileCard() {
  const t = useTranslations("account.profile");
  const queryClient = useQueryClient();
  const zonesId = useId();
  const zoneId = useId();
  const { theme, setTheme } = useTheme();
  const mounted = useInBrowser();
  const profile = useQuery(getProfileOptions());
  const save = useMutation({
    ...setProfileMutation(),
    meta: INLINE_ERROR,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: getProfileQueryKey() }),
  });
  const [draft, setDraft] = useState<string | null>(null);
  const zones =
    typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  const zone = draft ?? profile.data?.timezone ?? "";
  const changed = profile.data !== undefined && zone !== profile.data.timezone;
  const known = zones.length === 0 || zones.includes(zone) || zone === "UTC";
  const error = profile.error ?? save.error;

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (!profile.data || !changed || !known) return;
    save.mutate(
      { body: { language: profile.data.language, timezone: zone } },
      { onSuccess: () => setDraft(null) },
    );
  };

  return (
    <section
      aria-labelledby="profile-title"
      className="bg-surface-solid rounded-card flex flex-col gap-4 p-5 shadow-sm ring-1 ring-border"
    >
      <h2 id="profile-title" className="text-lg font-semibold">
        {t("title")}
      </h2>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t("language")}</span>
        <Segmented
          label={t("language")}
          value={profile.data?.language ?? "ru"}
          onChange={(language) => {
            if (profile.data) save.mutate({ body: { language, timezone: profile.data.timezone } });
          }}
          options={[
            { value: "ru", icon: Translate, label: "Русский" },
            { value: "en", icon: GlobeSimple, label: "English" },
          ]}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t("theme")}</span>
        <Segmented
          label={t("theme")}
          // the chosen theme is known only in the browser
          value={mounted && (theme === "light" || theme === "dark") ? theme : "system"}
          onChange={setTheme}
          options={[
            { value: "system", icon: Monitor, label: t("system") },
            { value: "dark", icon: Moon, label: t("dark") },
            { value: "light", icon: Sun, label: t("light") },
          ]}
        />
      </div>
      <form className="flex flex-col gap-1.5" onSubmit={submit}>
        <Label htmlFor={zoneId}>{t("zone")}</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id={zoneId}
            list={zonesId}
            value={zone}
            onChange={(event) => setDraft(event.target.value)}
            aria-invalid={changed && !known}
            className="max-w-xs"
            autoComplete="off"
          />
          <datalist id={zonesId}>
            {zones.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <Button type="submit" disabled={!changed || !known} loading={save.isPending}>
            <Check weight="bold" aria-hidden="true" />
            {t("save")}
          </Button>
        </div>
        <p className="text-muted-foreground text-[13px]">
          {changed && !known ? t("zoneUnknown") : t("zoneText")}
        </p>
      </form>
      <FailureNotice error={error} />
    </section>
  );
}

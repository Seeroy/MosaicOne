"use client";

import { getProfileOptions, setProfileMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Check, GlobeHemisphereWest } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { storedChoice } from "@/shared/hooks/stored-choice.ts";
import { useInBrowser } from "@/shared/hooks/useInBrowser";
import { offerKey, sameClock } from "./offered-zone.ts";

const dismissed = storedChoice("mosaic.time-zone-offer");

/** The zone is only offered: the owner may be reading from a machine set to some other place */
export function TimeZoneOffer() {
  const t = useTranslations("timeZoneOffer");
  const queryClient = useQueryClient();
  const profile = useQuery(getProfileOptions());
  const inBrowser = useInBrowser();
  const refused = dismissed.use();
  const save = useMutation({
    ...setProfileMutation(),
    // times on every screen are counted in the zone of the profile
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const device = inBrowser ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
  const current = profile.data?.timezone;
  const differs = Boolean(device && current && !sameClock(device, current, new Date()));
  const atHome = Boolean(device && current) && !differs;

  // back in the profile zone, so the next trip is asked about again
  useEffect(() => {
    if (atHome && dismissed.read()) dismissed.write("");
  }, [atHome]);

  if (!differs || !profile.data || !device || !current) return null;
  const key = offerKey(device, current);
  if (refused === key) return null;
  const { language } = profile.data;

  return (
    <section
      aria-label={t("label")}
      className="border-border bg-accent-soft flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 border-b px-3 py-1.5 text-xs sm:px-5"
    >
      <GlobeHemisphereWest
        weight="duotone"
        className="text-accent-text size-4 shrink-0"
        aria-hidden="true"
      />
      <p className="min-w-48 flex-1">
        <span className="font-medium">{t("title", { zone: device })}</span>{" "}
        <span className="text-muted-foreground">{t("text", { zone: current })}</span>
      </p>
      <div className="flex gap-1">
        <Button
          size="sm"
          loading={save.isPending}
          onClick={() => save.mutate({ body: { language, timezone: device } })}
        >
          <Check weight="bold" aria-hidden="true" />
          {t("switch")}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => dismissed.write(key)}>
          {t("keep")}
        </Button>
      </div>
    </section>
  );
}

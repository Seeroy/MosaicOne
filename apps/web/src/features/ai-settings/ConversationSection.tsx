"use client";

import {
  getConversationPartSettingsOptions,
  getConversationPartSettingsQueryKey,
  setConversationPartSettingsMutation,
} from "@mosaic/api-client";
import { ListCard } from "@mosaic/ui/components/list-card";
import { PageSection } from "@mosaic/ui/components/page-section";
import { SettingLine } from "@mosaic/ui/components/setting-line";
import { SwitchLine } from "@mosaic/ui/components/switch-line";
import { ChatCircleDots, Timer } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { AutosaveInput } from "@/shared/forms/AutosaveInput";

const DEFAULT_HOURS = 10;
const MAX_HOURS = 720;

const fitsHours = (typed: string): boolean => {
  const hours = Number(typed);
  return Number.isInteger(hours) && hours >= 1 && hours <= MAX_HOURS;
};

/** When the main conversation starts over */
export function ConversationSection() {
  const t = useTranslations("aiSettings.behaviour.conversation");
  const queryClient = useQueryClient();
  const stored = useQuery(getConversationPartSettingsOptions());
  const save = useMutation({
    ...setConversationPartSettingsMutation(),
    // one after another, or a slower early answer would undo a later choice
    scope: { id: "conversation-part" },
    meta: QUIET_SUCCESS,
    onSuccess: (saved) => queryClient.setQueryData(getConversationPartSettingsQueryKey(), saved),
  });
  if (!stored.data) return <FailureNotice error={stored.error} />;
  const { newPartAfterHours: hours } = save.isPending ? save.variables.body : stored.data;
  const set = (newPartAfterHours: number | null): void =>
    save.mutate({ body: { newPartAfterHours } });

  return (
    <PageSection id="conversation" title={t("title")}>
      <ListCard>
        <SwitchLine
          icon={ChatCircleDots}
          title={t("newPart")}
          note={t("newPartHint")}
          checked={hours !== null}
          onChange={(on) => set(on ? DEFAULT_HOURS : null)}
        />
        {hours !== null && (
          <SettingLine icon={Timer} title={t("hours")} note={t("hoursHint")} htmlFor="part-hours">
            <AutosaveInput
              id="part-hours"
              inputMode="numeric"
              className="w-24 font-mono"
              value={String(hours)}
              fits={fitsHours}
              onSave={(typed) => set(Number(typed))}
            />
          </SettingLine>
        )}
      </ListCard>
    </PageSection>
  );
}

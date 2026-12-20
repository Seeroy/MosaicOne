"use client";

import {
  getConfirmationSettingsOptions,
  getConfirmationSettingsQueryKey,
  setConfirmationSettingsMutation,
} from "@mosaic/api-client";
import { ListCard } from "@mosaic/ui/components/list-card";
import { PageSection } from "@mosaic/ui/components/page-section";
import { Segmented } from "@mosaic/ui/components/segmented";
import { SettingLine } from "@mosaic/ui/components/setting-line";
import { SwitchLine } from "@mosaic/ui/components/switch-line";
import { Feather, HandPalm, ListChecks, ShieldCheck } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";

/** What the agent may do before the owner has agreed */
export function WriteSection() {
  const t = useTranslations("aiSettings.behaviour.write");
  const queryClient = useQueryClient();
  const stored = useQuery(getConfirmationSettingsOptions());
  const save = useMutation({
    ...setConfirmationSettingsMutation(),
    // one after another, or a slower early answer would undo a later choice
    scope: { id: "ask-before-write" },
    meta: QUIET_SUCCESS,
    onSuccess: (saved) => queryClient.setQueryData(getConfirmationSettingsQueryKey(), saved),
  });
  if (!stored.data) return <FailureNotice error={stored.error} />;
  // a switch moves at once and goes back if the hub refuses
  const shown = { ...stored.data, ...(save.isPending && save.variables.body) };

  return (
    <PageSection id="write" title={t("title")}>
      <ListCard>
        <SwitchLine
          icon={ShieldCheck}
          title={t("ask")}
          note={t("askHint")}
          checked={shown.askBeforeWrite}
          onChange={(askBeforeWrite) => save.mutate({ body: { ...shown, askBeforeWrite } })}
        />
        <SettingLine
          icon={ListChecks}
          title={t("plan")}
          note={t(shown.planApproval === "soft" ? "planSoftHint" : "planAlwaysHint")}
        >
          <Segmented
            label={t("plan")}
            value={shown.planApproval}
            onChange={(planApproval) => save.mutate({ body: { ...shown, planApproval } })}
            options={[
              { value: "soft", icon: Feather, label: t("planSoft") },
              { value: "always", icon: HandPalm, label: t("planAlways") },
            ]}
          />
        </SettingLine>
      </ListCard>
    </PageSection>
  );
}

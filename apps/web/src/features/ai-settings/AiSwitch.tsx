"use client";

import { getAiStatusOptions, getAiStatusQueryKey, setAiEnabledMutation } from "@mosaic/api-client";
import { ListCard } from "@mosaic/ui/components/list-card";
import { SwitchLine } from "@mosaic/ui/components/switch-line";
import { Power } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";

export function AiSwitch() {
  const t = useTranslations("aiSettings.switch");
  const queryClient = useQueryClient();
  const status = useQuery(getAiStatusOptions());
  const toggle = useMutation({
    ...setAiEnabledMutation(),
    meta: QUIET_SUCCESS,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: getAiStatusQueryKey() }),
  });
  if (!status.data) return <FailureNotice error={status.error} />;
  return (
    <ListCard>
      <SwitchLine
        icon={Power}
        title={t("title")}
        note={t("hint")}
        checked={toggle.isPending ? toggle.variables.body.enabled : status.data.enabled}
        onChange={(enabled) => toggle.mutate({ body: { enabled } })}
      />
    </ListCard>
  );
}

"use client";

import { getOnboardingQueryKey, restartOnboardingMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { ArrowSquareOut, MagicWand } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";

export function WizardRestart() {
  const t = useTranslations("about.wizard");
  const router = useRouter();
  const queryClient = useQueryClient();
  const restart = useMutation({
    ...restartOnboardingMutation(),
    meta: QUIET_SUCCESS,
    onSuccess: (state) => {
      // or the wizard opens in its cached finished state
      queryClient.setQueryData(getOnboardingQueryKey(), state);
      router.push("/welcome");
    },
  });
  return (
    <Card id="wizard" className="shrink-0 flex-row flex-wrap items-center gap-3.5 p-5">
      <span className="bg-accent-soft text-accent-text rounded-small grid size-10 shrink-0 place-items-center">
        <MagicWand weight="duotone" className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <h2 className="text-[15px] leading-snug font-medium">{t("title")}</h2>
        <p className="text-muted-foreground mt-0.5 text-[13px] leading-snug">{t("text")}</p>
      </div>
      <Button variant="outline" loading={restart.isPending} onClick={() => restart.mutate({})}>
        <ArrowSquareOut weight="bold" aria-hidden="true" />
        {t("button")}
      </Button>
    </Card>
  );
}

"use client";

import {
  getRegistrationOptions,
  getRegistrationQueryKey,
  setRegistrationMutation,
} from "@mosaic/api-client";
import { EnvelopeSimpleOpen, Lock } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { StepUpGate } from "@/features/modules/StepUpGate";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { ModeChoice } from "./ModeChoice";

/** Who may make an account */
export function RegistrationPanel() {
  const t = useTranslations("users.registration");
  const queryClient = useQueryClient();
  const registration = useQuery(getRegistrationOptions());
  const save = useMutation({
    ...setRegistrationMutation(),
    meta: INLINE_ERROR,
    onSuccess: (next) => queryClient.setQueryData(getRegistrationQueryKey(), next),
  });
  const mode = registration.data?.mode;
  const choose = (next: "closed" | "invite") => (): void => {
    if (next !== mode) save.mutate({ body: { mode: next } });
  };

  return (
    <section aria-labelledby="registration-title" className="flex flex-col gap-3">
      <h2 id="registration-title" className="text-lg font-semibold">
        {t("title")}
      </h2>
      <FailureNotice error={registration.error} />
      <div
        role="radiogroup"
        aria-labelledby="registration-title"
        className="grid gap-3 sm:grid-cols-2"
      >
        <ModeChoice
          icon={Lock}
          title={t("closed.title")}
          text={t("closed.text")}
          checked={mode === "closed"}
          disabled={!mode || save.isPending}
          onChoose={choose("closed")}
        />
        <ModeChoice
          icon={EnvelopeSimpleOpen}
          title={t("invite.title")}
          text={t("invite.text")}
          checked={mode === "invite"}
          disabled={!mode || save.isPending}
          onChoose={choose("invite")}
        />
      </div>
      {save.isError && (
        <StepUpGate
          error={save.error}
          onOpened={() => save.variables && save.mutate(save.variables)}
        />
      )}
    </section>
  );
}

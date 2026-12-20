"use client";

import { Check } from "@phosphor-icons/react";
import { getSecurityStatusQueryKey, stepUpMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";

/** Unlocks dangerous actions for ten minutes */
export function StepUpForm({ onOpened }: { onOpened?: () => void }) {
  const t = useTranslations("security.stepUp");
  const queryClient = useQueryClient();
  const [value, setValue] = useState("");
  const step = useMutation({
    ...stepUpMutation(),
    meta: { success: t("accepted"), error: false },
    onSuccess: () => {
      setValue("");
      void queryClient.invalidateQueries({ queryKey: getSecurityStatusQueryKey() });
      onOpened?.();
    },
  });
  const refused = useFieldErrors(step.error, {
    value: { paths: ["code", "recoveryCode"], codes: ["TOTP_CODE_INVALID"] },
  });
  const id = useId();
  const field = refused.field("value", id);
  const text = value.trim();
  const isTotp = /^\d{6}$/.test(text);

  return (
    <form
      ref={refused.form}
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        step.mutate({ body: isTotp ? { code: text } : { recoveryCode: text } });
      }}
    >
      <div className="flex items-center gap-2">
        <Input
          id={id}
          {...field.control}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          inputMode="text"
          autoComplete="one-time-code"
          placeholder={t("placeholder")}
          aria-label={t("label")}
          className="w-52 font-mono"
        />
        <Button type="submit" disabled={text.length < 6} loading={step.isPending}>
          <Check weight="bold" aria-hidden="true" />
          {t("submit")}
        </Button>
      </div>
      {field.error}
      <p className="text-muted-foreground text-xs">{t("hint")}</p>
      {refused.rest && <ProblemNotice problem={refused.rest} />}
    </form>
  );
}

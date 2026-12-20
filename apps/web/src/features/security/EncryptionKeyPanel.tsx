"use client";

import { getSecurityStatusOptions, revealEncryptionKeyMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Copy, Eye, EyeSlash, Key } from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useToast } from "@/shared/toast/useToast";
import { StepUpForm } from "./StepUpForm";

/** Secrets are lost without a copy outside backups, the value is dropped on hide */
export function EncryptionKeyPanel() {
  const t = useTranslations("security.key");
  const toast = useToast();
  const status = useQuery(getSecurityStatusOptions());
  const reveal = useMutation({ ...revealEncryptionKeyMutation(), gcTime: 0, meta: OWN_FEEDBACK });
  const [copied, setCopied] = useState(false);
  const open =
    status.data !== undefined && (!status.data.totpEnabled || status.data.stepUpUntil !== null);
  const key = reveal.data;
  const copy = async (text: string): Promise<void> => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.show(t("copied"));
  };

  return (
    <section
      aria-labelledby="key-title"
      className="bg-surface-solid rounded-card flex flex-col gap-3 p-5 shadow-sm ring-1 ring-border"
    >
      <h2 id="key-title" className="flex items-center gap-2 text-lg font-semibold">
        <Key weight="duotone" className="text-accent-text size-5" />
        {t("title")}
      </h2>
      <p className="text-muted-foreground text-sm">{t("text")}</p>
      {!status.data ? null : key ? (
        <>
          <code className="bg-surface-warm rounded-small px-3 py-2 font-mono text-sm break-all">
            {key.name}={key.value}
          </code>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void copy(`${key.name}=${key.value}`)}
            >
              <Copy weight="duotone" />
              {copied ? t("copied") : t("copy")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                reveal.reset();
                setCopied(false);
              }}
            >
              <EyeSlash weight="duotone" />
              {t("hide")}
            </Button>
          </div>
        </>
      ) : open ? (
        <Button
          variant="outline"
          className="self-start"
          loading={reveal.isPending}
          onClick={() => reveal.mutate({})}
        >
          <Eye weight="duotone" />
          {t("show")}
        </Button>
      ) : (
        <StepUpForm />
      )}
      <FailureNotice error={reveal.error} />
    </section>
  );
}

"use client";

import { FailureNotice } from "@/shared/errors/FailureNotice";
import { installSkillMutation, type InstallSkillRequest } from "@mosaic/api-client";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { Books, Link, FileArrowUp, DownloadSimple } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toBase64 } from "@/shared/files/to-base64.ts";
import { CatalogSearch } from "./CatalogSearch";
import { RiskNote } from "./RiskNote";
import { SkillUrlForm } from "./SkillUrlForm";
import { useRefreshExtensions } from "./useRefreshExtensions";

export type Way = "catalog" | "url" | "file";

const MAX_BYTES = 10 * 1024 * 1024;

export function AddSkillWays({ onAdded }: { onAdded: () => void }) {
  const t = useTranslations("extensions.add");
  const [way, setWay] = useState<Way>("catalog");
  const [tooLarge, setTooLarge] = useState(false);
  const refresh = useRefreshExtensions();
  const install = useMutation({
    ...installSkillMutation(),
    meta: { success: t("skillInstalled"), error: false },
    onSuccess: async () => {
      await refresh();
      onAdded();
    },
  });
  const send = (source: InstallSkillRequest["source"]): void =>
    install.mutate({ body: { source } });
  const sending = install.isPending ? install.variables.body?.source : undefined;

  const upload = async (file: File): Promise<void> => {
    setTooLarge(file.size > MAX_BYTES);
    if (file.size > MAX_BYTES) return;
    send({ kind: "upload", filename: file.name, content: await toBase64(file) });
  };

  return (
    <>
      <Segmented
        label={t("way")}
        value={way}
        onChange={(next) => {
          setWay(next);
          install.reset();
        }}
        options={[
          { value: "catalog", label: t("catalog"), icon: Books },
          { value: "url", label: t("byUrl"), icon: Link },
          { value: "file", label: t("byFile"), icon: FileArrowUp },
        ]}
      />
      <RiskNote />
      <FailureNotice error={install.error} />
      {way === "catalog" && (
        <CatalogSearch
          busy={sending?.kind === "catalog" ? sending : null}
          onInstall={(skill) => send({ kind: "catalog", ...skill })}
        />
      )}
      {way === "url" && (
        <SkillUrlForm busy={install.isPending} onInstall={(url) => send({ kind: "url", url })} />
      )}
      {way === "file" && (
        <>
          <p className="text-muted-foreground text-sm">{t("fileHint")}</p>
          <Button
            variant="primary"
            className="focus-within:ring-ring self-start focus-within:ring-2"
            loading={install.isPending}
            render={<label />}
          >
            <DownloadSimple weight="bold" aria-hidden="true" />
            {t("chooseFile")}
            <input
              type="file"
              accept=".md,.zip"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void upload(file);
              }}
            />
          </Button>
          {tooLarge && (
            <p role="alert" className="text-danger text-sm">
              {t("tooLarge")}
            </p>
          )}
        </>
      )}
    </>
  );
}

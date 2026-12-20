"use client";

import { exportSettingsArchiveMutation, importSettingsArchive } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { DownloadSimple, LockKey, UploadSimple } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { StepUpForm } from "@/features/security/StepUpForm";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { saveBlob } from "@/shared/files/save-blob";

const MAX_BYTES = 12 * 1024 * 1024;

export function SettingsArchivePanel() {
  const t = useTranslations("data.settingsArchive");
  const administrator = useIsAdministrator();
  const client = useQueryClient();
  const [file, setFile] = useState<File>();
  const [key, setKey] = useState("");
  const [fileError, setFileError] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const download = useMutation({ ...exportSettingsArchiveMutation(), meta: OWN_FEEDBACK });
  const restore = useMutation({
    mutationFn: async (archive: string) => {
      const sourceKey = key.trim();
      return importSettingsArchive({
        body: { archive, ...(sourceKey && { sourceKey }) },
        throwOnError: true,
      });
    },
    meta: OWN_FEEDBACK,
    onSuccess: () => {
      setKey("");
      setConfirmed(false);
      void client.invalidateQueries();
    },
  });
  const error = restore.error ?? download.error;
  const busy = download.isPending || restore.isPending;
  if (administrator !== true) return null;

  async function importFile(selected: File) {
    setFileError(false);
    download.reset();
    restore.reset();
    try {
      if (selected.size > MAX_BYTES) {
        setFileError(true);
        return;
      }
      const archive = (await selected.text()).trim();
      if (!archive.startsWith("v2.")) {
        setFileError(true);
        return;
      }
      restore.mutate(archive);
    } catch {
      setFileError(true);
    }
  }

  return (
    <section
      aria-labelledby="settings-archive-title"
      className="bg-surface-solid rounded-card flex flex-col gap-3 p-4 shadow-sm ring-1 ring-border"
    >
      <h2 id="settings-archive-title" className="flex items-center gap-2 text-lg font-semibold">
        <LockKey weight="duotone" className="text-accent-text size-5" />
        {t("title")}
      </h2>
      <p className="text-muted-foreground text-sm">{t("description")}</p>
      <Button
        className="self-start"
        loading={download.isPending}
        disabled={busy}
        onClick={() => {
          restore.reset();
          download.mutate(
            {},
            { onSuccess: (blob) => saveBlob(blob, "mosaicone-settings.mosaicsettings") },
          );
        }}
      >
        <DownloadSimple />
        {t("export")}
      </Button>
      <form
        className="border-border grid gap-3 border-t pt-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (file && confirmed && !busy) void importFile(file);
        }}
      >
        <p className="text-muted-foreground text-sm">{t("merge")}</p>
        <label className="grid gap-1 text-sm">
          {t("file")}
          <Input
            type="file"
            accept=".mosaicsettings"
            disabled={busy}
            onChange={(event) => {
              setFile(event.target.files?.[0]);
              setFileError(false);
              setConfirmed(false);
              restore.reset();
            }}
          />
        </label>
        <label className="grid gap-1 text-sm">
          {t("key")}
          <Input
            type="password"
            maxLength={128}
            value={key}
            autoComplete="off"
            disabled={busy}
            onChange={(event) => setKey(event.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={!file || busy}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          {t("confirm")}
        </label>
        <Button
          type="submit"
          variant="outline"
          className="justify-self-start"
          loading={restore.isPending}
          disabled={!confirmed || !file || busy}
        >
          <UploadSimple />
          {t("import")}
        </Button>
      </form>
      {fileError && (
        <p role="alert" className="text-destructive text-sm">
          {t("fileError")}
        </p>
      )}
      {restore.isSuccess && (
        <p role="status" className="text-sm">
          {t("imported")}
        </p>
      )}
      {restore.isError && toProblem(restore.error).code === "VALIDATION_FAILED" ? (
        <p role="alert" className="text-destructive text-sm">
          {t("invalid")}
        </p>
      ) : (
        <FailureNotice error={error} />
      )}
      {error && toProblem(error).code === "STEP_UP_REQUIRED" && (
        <StepUpForm
          onOpened={() => {
            download.reset();
            restore.reset();
          }}
        />
      )}
    </section>
  );
}

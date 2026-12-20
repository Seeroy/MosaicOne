"use client";

import {
  downloadDataExportMutation,
  listDataExportsOptions,
  listDataExportsQueryKey,
  requestDataExportMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { DownloadSimple, FileZip, Package } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { StepUpForm } from "@/features/security/StepUpForm";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { saveBlob } from "@/shared/files/save-blob";

/** Built in the background, downloadable for a day */
export function ExportPanel() {
  const t = useTranslations("data.export");
  const format = useFormatter();
  const client = useQueryClient();
  const list = useQuery({
    ...listDataExportsOptions(),
    refetchInterval: (query) =>
      query.state.data?.exports.some((item) => ["queued", "running"].includes(item.status))
        ? 2_000
        : false,
  });
  const request = useMutation({
    ...requestDataExportMutation(),
    meta: { success: t("queued"), error: false },
    onSuccess: () => client.invalidateQueries({ queryKey: listDataExportsQueryKey() }),
  });
  const download = useMutation({ ...downloadDataExportMutation(), meta: OWN_FEEDBACK });
  const failed = request.error ?? download.error;
  const building = list.data?.exports.some((item) => ["queued", "running"].includes(item.status));

  return (
    <section
      aria-labelledby="export-title"
      className="bg-surface-solid rounded-card flex flex-col gap-3 p-4 shadow-sm ring-1 ring-border"
    >
      <h2 id="export-title" className="flex items-center gap-2 text-lg font-semibold">
        <Package weight="duotone" className="text-accent-text size-5" />
        {t("title")}
      </h2>
      <p className="text-muted-foreground text-sm">{t("text")}</p>
      <Button
        className="self-start"
        loading={request.isPending || building === true}
        onClick={() => request.mutate({})}
      >
        <FileZip weight="duotone" />
        {t("button")}
      </Button>
      {(list.data?.exports.length ?? 0) > 0 && (
        <ul className="divide-border flex flex-col divide-y" aria-live="polite">
          {list.data?.exports.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-2 py-2">
              <Badge variant={item.status === "failed" ? "destructive" : "outline"}>
                {t(`status.${item.status}`)}
              </Badge>
              <span className="text-meta font-mono text-xs">
                {format.dateTime(new Date(item.createdAt), {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {item.bytes !== null &&
                  ` · ${format.number(item.bytes / 1_048_576, { maximumFractionDigits: 1 })} MB`}
              </span>
              {item.status === "ready" && item.expiresAt && (
                <>
                  <span className="text-muted-foreground text-xs">
                    {t("until", {
                      time: format.dateTime(new Date(item.expiresAt), {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                    })}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="ml-auto"
                    loading={download.isPending && download.variables?.path.id === item.id}
                    onClick={() =>
                      download.mutate(
                        { path: { id: item.id } },
                        {
                          onSuccess: (blob) =>
                            saveBlob(
                              blob,
                              `mosaicone-export-${new Date(item.createdAt).toISOString().slice(0, 10)}.zip`,
                            ),
                        },
                      )
                    }
                  >
                    <DownloadSimple weight="duotone" />
                    {t("download")}
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <FailureNotice error={failed} />
      {failed && toProblem(failed).code === "STEP_UP_REQUIRED" && (
        <StepUpForm
          onOpened={() => {
            request.reset();
            download.reset();
          }}
        />
      )}
    </section>
  );
}

"use client";

import { confirmDialog } from "@mosaic/ui/modals";
import {
  ClockCounterClockwise,
  Trash,
  ArrowCounterClockwise,
  ArrowsLeftRight,
  Check,
} from "@phosphor-icons/react";
import {
  deleteMemoryFileMutation,
  getMemoryFileOptions,
  getMemoryFileQueryKey,
  listMemoryFilesQueryKey,
  restoreMemoryVersionMutation,
  writeMemoryFileMutation,
  writeMemoryFile,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { Label } from "@mosaic/ui/components/ui/label";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { DiffView } from "@/features/artifacts/DiffView";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useUndoToast } from "@/shared/toast/useUndoToast";

export function MemoryEditor({ path, onGone }: { path: string; onGone: () => void }) {
  const t = useTranslations("memory");
  const common = useTranslations("common");

  const format = useFormatter();
  const queryClient = useQueryClient();
  const file = useQuery(getMemoryFileOptions({ query: { path } }));
  const refresh = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: listMemoryFilesQueryKey() });
    await queryClient.invalidateQueries({ queryKey: getMemoryFileQueryKey({ query: { path } }) });
  };
  const save = useMutation({
    ...writeMemoryFileMutation(),
    onSuccess: refresh,
    meta: OWN_FEEDBACK,
  });
  const restore = useMutation({
    ...restoreMemoryVersionMutation(),
    onSuccess: refresh,
    meta: OWN_FEEDBACK,
  });
  const remove = useMutation({
    ...deleteMemoryFileMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: async () => {
      await refresh();
      onGone();
    },
  });
  const [text, setText] = useState<string | null>(null);
  const [always, setAlways] = useState<boolean | null>(null);
  const [compare, setCompare] = useState<string | null>(null);
  const offerUndo = useUndoToast();

  const data = file.data;
  if (!data) return file.isError ? <ProblemNotice problem={toProblem(file.error)} /> : null;
  const content = text ?? data.content;
  const pinned = always ?? data.alwaysInContext;
  const dirty = content !== data.content || pinned !== data.alwaysInContext;
  const against = data.versions.find((version) => version.id === compare);
  // undo writes the old text back as a new version, which also restores a deleted file
  const putBack = (): (() => Promise<unknown>) => {
    const body = { path: data.path, content: data.content, alwaysInContext: data.alwaysInContext };
    return () => writeMemoryFile({ body, throwOnError: true });
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-muted-foreground text-xs">
          {t("updated", {
            when: format.dateTime(new Date(data.updatedAt), {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            }),
          })}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto"
          loading={remove.isPending}
          onClick={async () => {
            if (
              !(await confirmDialog({
                title: t("deleteConfirm", { path: data.path }),
                description: t("deleteConfirmText"),
                destructive: true,
              }))
            )
              return;
            const back = putBack();
            const removed = t("removed", { path: data.path });
            // not `mutate`, the editor unmounts with the file and drops per-call callbacks
            void remove
              .mutateAsync({ query: { path: data.path } })
              .then(() => offerUndo(removed, back))
              .catch(() => undefined);
          }}
        >
          <Trash weight="duotone" />
          {t("delete")}
        </Button>
      </div>

      <Textarea
        value={content}
        onChange={(event) => setText(event.target.value)}
        aria-label={t("text")}
        className="min-h-48 font-mono text-sm max-sm:flex-1 sm:max-h-[45dvh]"
        spellCheck={false}
      />
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Switch id="always" checked={pinned} onCheckedChange={setAlways} />
          <Label htmlFor="always">{t("always")}</Label>
        </div>
        <span className="text-meta font-mono text-xs">{t("size", { count: content.length })}</span>
        <Button
          className="ml-auto"
          disabled={!dirty}
          loading={save.isPending}
          onClick={() => {
            const back = putBack();
            save.mutate(
              { body: { path: data.path, content, alwaysInContext: pinned } },
              {
                onSuccess: () => {
                  setText(null);
                  setAlways(null);
                  offerUndo(common("saved"), back);
                },
              },
            );
          }}
        >
          <Check weight="bold" aria-hidden="true" />
          {t("save")}
        </Button>
      </div>
      <FailureNotice error={save.error ?? restore.error ?? remove.error} />

      <section aria-labelledby="versions-title" className="flex flex-col gap-2">
        <h3 id="versions-title" className="flex items-center gap-2 text-sm font-semibold">
          <ClockCounterClockwise weight="duotone" className="size-4" />
          {t("versions")}
        </h3>
        <ul className="flex flex-col">
          {data.versions.map((version, index) => (
            <li
              key={version.id}
              className="border-border flex flex-wrap items-center gap-2 border-b py-2 text-sm last:border-b-0"
            >
              <span className="text-meta font-mono text-xs">
                {format.dateTime(new Date(version.createdAt), {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <Badge variant="outline">
                {version.source === "owner"
                  ? t("by.owner")
                  : version.source === "restore"
                    ? t("by.restore")
                    : t("by.agent")}
              </Badge>
              {index === 0 ? (
                <Badge variant="secondary">{t("current")}</Badge>
              ) : (
                <span className="ml-auto flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCompare(compare === version.id ? null : version.id)}
                  >
                    <ArrowsLeftRight weight="bold" aria-hidden="true" />
                    {t("compare")}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={restore.isPending && restore.variables?.body.versionId === version.id}
                    onClick={() => {
                      const back = putBack();
                      restore.mutate(
                        { body: { path: data.path, versionId: version.id } },
                        {
                          onSuccess: () => {
                            setText(null);
                            offerUndo(t("restored", { path: data.path }), back);
                          },
                        },
                      );
                    }}
                  >
                    <ArrowCounterClockwise weight="bold" aria-hidden="true" />
                    {t("restore")}
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ul>
        {against && (
          <div className="border-border rounded-control max-h-80 overflow-auto border">
            <DiffView
              before={against.content}
              after={data.content}
              beforeLabel={t("compareOld")}
              afterLabel={t("current")}
            />
          </div>
        )}
      </section>
    </div>
  );
}

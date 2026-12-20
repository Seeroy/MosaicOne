"use client";

import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { bulkArtifacts, type BulkArtifactsBody } from "@mosaic/api-client";
import { Books, Trash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toProblem, type Problem } from "@/shared/api/problem";
import { FileDropOverlay } from "@/shared/drop/FileDropOverlay";
import { useFileDrop } from "@/shared/drop/useFileDrop.ts";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useDebounced } from "@/shared/hooks/useDebounced.ts";
import { toastStore } from "@/shared/toast/toast-store";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import { ArtifactConfirmDialog } from "./ArtifactConfirmDialog";
import { ArtifactDock } from "./ArtifactDock";
import { type ArtifactLayout, ArtifactFilterBar } from "./ArtifactFilterBar";
import { ArtifactItems } from "./ArtifactItems";
import { ArtifactPager } from "./ArtifactPager";
import { useArtifactPanel } from "./ArtifactPanelContext";
import { ArtifactQuota } from "./ArtifactQuota";
import { ArtifactSelectionBar } from "./ArtifactSelectionBar";
import { ArtifactUploadButton } from "./ArtifactUploadButton";
import { ArtifactsEmpty } from "./ArtifactsEmpty";
import { isFiltered, listQuery, NO_FILTERS } from "./library-filters.ts";
import { SelectAll } from "./SelectAll";
import { TagDialog } from "./TagDialog";
import { UploadFailures } from "./UploadFailures";
import { useArtifactUpload } from "./useArtifactUpload.ts";
import {
  PAGE_SIZE,
  useArtifactActions,
  useArtifactList,
  useArtifactUsage,
} from "./useArtifacts.ts";

type Tab = "library" | "trash";

export function ArtifactLibrary() {
  const t = useTranslations("artifacts");
  const panel = useArtifactPanel();
  const [tab, setTab] = useState<Tab>("library");
  const [layout, setLayout] = useState<ArtifactLayout>("grid");
  const [filters, setFilters] = useState(NO_FILTERS);
  const q = useDebounced(filters.search.trim(), 250);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<Problem | null>(null);
  const [confirm, setConfirm] = useState<"purge" | "empty" | null>(null);
  const [tagging, setTagging] = useState(false);
  const offerUndo = useUndoToast();

  const trashed = tab === "trash";
  const list = useArtifactList(listQuery(filters, q, trashed, page));
  const usage = useArtifactUsage();
  const { bulk, emptyTrash } = useArtifactActions();
  const uploads = useArtifactUpload();

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const tags = [
    ...new Set([...items.flatMap((item) => item.tags), ...(filters.tag ? [filters.tag] : [])]),
  ].toSorted();
  const filtered = isFiltered(filters, q);

  const resetPaging = (): void => {
    setPage(0);
    setSelected(new Set());
  };
  const fail = (error: unknown): void => {
    // the refusal is worded on the page, a window over it would hide it
    setConfirm(null);
    setTagging(false);
    setProblem(toProblem(error));
  };
  const ids = [...selected];

  const toggle = (id: string, on: boolean): void =>
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const run = (body: BulkArtifactsBody, after?: (affected: number) => void): void => {
    setProblem(null);
    bulk.mutate(
      { body },
      {
        onSuccess: ({ affected }) => {
          // moving to the trash owes an undo instead
          if (body.action !== "trash") toastStore.show(t(`done.${body.action}`));
          setSelected(new Set());
          setConfirm(null);
          setTagging(false);
          after?.(affected);
        },
        onError: fail,
      },
    );
  };

  const moveToTrash = (): void =>
    run({ action: "trash", ids }, (affected) => {
      offerUndo(t("trashedToast", { count: affected }), () =>
        bulkArtifacts({ body: { action: "restore", ids }, throwOnError: true }),
      );
    });

  const onFiles = async (files: File[]): Promise<void> => {
    setProblem(null);
    const { sent } = await uploads.send(files);
    if (sent.length > 0) toastStore.show(t("done.uploaded", { count: sent.length }));
  };
  const drop = useFileDrop((files) => void onFiles(files), { enabled: !trashed });

  const nothing = !list.isPending && items.length === 0;

  return (
    <div className="flex h-full min-h-0">
      <div className="relative min-w-0 flex-1" {...drop.handlers}>
        {drop.over && <FileDropOverlay title={t("drop")} hint={t("dropHint")} />}
        <div data-under-tabbar className="h-full overflow-y-auto">
          <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-5 py-8">
            <div data-tour="artifacts-tabs" className="flex flex-wrap items-center gap-3">
              <h1 className="text-[28px] leading-tight font-semibold tracking-tight">
                {t("title")}
              </h1>
              <Segmented
                label={t("title")}
                value={tab}
                onChange={(next) => {
                  setTab(next);
                  resetPaging();
                }}
                options={[
                  { value: "library", icon: Books, label: t("libraryTab") },
                  {
                    value: "trash",
                    icon: Trash,
                    label: `${t("trashTab")}${usage.data && usage.data.trashed > 0 ? ` · ${usage.data.trashed}` : ""}`,
                  },
                ]}
              />
              <span className="ml-auto flex items-center gap-2">
                {trashed ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={(usage.data?.trashed ?? 0) === 0}
                    onClick={() => setConfirm("empty")}
                  >
                    <Trash weight="duotone" />
                    {t("emptyTrashAction")}
                  </Button>
                ) : (
                  <ArtifactUploadButton
                    busy={uploads.busy}
                    onFiles={(files) => void onFiles(files)}
                  />
                )}
              </span>
            </div>

            {usage.data && <ArtifactQuota usage={usage.data} />}

            <ArtifactFilterBar
              filters={filters}
              tags={tags}
              trashed={trashed}
              filtered={filtered}
              layout={layout}
              onChange={(change) => {
                setFilters((current) => ({ ...current, ...change }));
                resetPaging();
              }}
              onLayout={setLayout}
            />

            {selected.size > 0 && (
              <ArtifactSelectionBar
                ids={ids}
                trashed={trashed}
                busy={bulk.isPending}
                onRun={run}
                onPurge={() => setConfirm("purge")}
                onTag={() => setTagging(true)}
                onTrash={moveToTrash}
                onClear={() => setSelected(new Set())}
              />
            )}

            {problem && <ProblemNotice problem={problem} />}
            <UploadFailures failed={uploads.failed} />
            <FailureNotice error={list.error} />

            {nothing && <ArtifactsEmpty filtered={filtered} trashed={trashed} />}

            {items.length > 0 && (
              <SelectAll
                checked={selected.size === items.length}
                onChange={(checked) =>
                  setSelected(checked ? new Set(items.map((item) => item.id)) : new Set())
                }
              />
            )}

            <ArtifactItems items={items} layout={layout} selected={selected} onSelect={toggle} />

            {total > PAGE_SIZE && (
              <ArtifactPager
                page={page}
                total={total}
                onPage={(next) => {
                  setPage(next);
                  setSelected(new Set());
                }}
              />
            )}
          </div>
        </div>
      </div>

      {panel?.openId && <ArtifactDock id={panel.openId} onClose={panel.close} inLibrary />}

      <ArtifactConfirmDialog
        open={confirm === "purge"}
        title={t("purgeTitle")}
        body={t("purgeBody")}
        action={t("purge")}
        busy={bulk.isPending}
        onConfirm={() => run({ action: "purge", ids })}
        onClose={() => setConfirm(null)}
      />
      <ArtifactConfirmDialog
        open={confirm === "empty"}
        title={t("emptyTrashTitle")}
        body={t("emptyTrashBody")}
        action={t("emptyTrashAction")}
        busy={emptyTrash.isPending}
        onConfirm={() =>
          emptyTrash.mutate(
            {},
            {
              onSuccess: () => {
                setConfirm(null);
                toastStore.show(t("done.emptied"));
              },
              onError: fail,
            },
          )
        }
        onClose={() => setConfirm(null)}
      />
      <TagDialog
        open={tagging}
        busy={bulk.isPending}
        onClose={() => setTagging(false)}
        onApply={(newTag) => run({ action: "tag", ids, add: [newTag], remove: [] })}
      />
    </div>
  );
}

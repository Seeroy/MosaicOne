"use client";

import { MagnifyingGlass, Plus, UploadSimple } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { useTranslations } from "next-intl";
import { useDeferredValue, useRef, useState } from "react";
import { KIND_ICON } from "@/features/artifacts/artifact-meta.ts";
import { UploadFailures } from "@/features/artifacts/UploadFailures";
import { useArtifactUpload } from "@/features/artifacts/useArtifactUpload.ts";
import { useArtifactList } from "@/features/artifacts/useArtifacts.ts";
import { type Problem, toProblem } from "@/shared/api/problem";
import { FileDropOverlay } from "@/shared/drop/FileDropOverlay";
import { useFileDrop } from "@/shared/drop/useFileDrop.ts";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useProject } from "./useProjects.ts";

const FOUND = 50;

export function AddFilesDialog({
  projectId,
  attached,
  open,
  onClose,
}: {
  projectId: string;
  attached: ReadonlySet<string>;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("projects");
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<Problem | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const list = useArtifactList({ ...(q !== "" && { q }), limit: FOUND, offset: 0 });
  const uploads = useArtifactUpload();
  const { addFiles } = useProject(projectId);
  const items = (list.data?.items ?? []).filter((item) => !attached.has(item.id));

  const close = (): void => {
    setPicked(new Set());
    setSearch("");
    setProblem(null);
    uploads.clear();
    onClose();
  };

  const attach = async (artifactIds: string[]): Promise<void> => {
    await addFiles.mutateAsync({ path: { id: projectId }, body: { artifactIds } });
    close();
  };

  const send = async (files: File[]): Promise<void> => {
    setProblem(null);
    const { failed } = await uploads.send(files, (id) =>
      addFiles.mutateAsync({ path: { id: projectId }, body: { artifactIds: [id] } }),
    );
    // stays open to say which files did not make it
    if (failed.length === 0) close();
  };
  const drop = useFileDrop((files) => void send(files));

  const run = (work: Promise<void>): void => {
    setProblem(null);
    work.catch((error: unknown) => setProblem(toProblem(error)));
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-4 sm:max-w-lg" {...drop.handlers}>
        {drop.over && <FileDropOverlay title={t("drop")} hint={t("dropHint")} />}
        <DialogHeader>
          <DialogTitle>{t("pickTitle")}</DialogTitle>
          <DialogDescription>{t("pickHint")}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <MagnifyingGlass
            className="text-meta pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            maxLength={200}
            placeholder={t("pickSearch")}
            aria-label={t("pickSearch")}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <ul className="-mx-1 flex min-h-24 flex-1 flex-col gap-0.5 overflow-y-auto px-1">
          {items.map((item) => {
            const Glyph = KIND_ICON[item.kind];
            return (
              <li key={item.id}>
                <label className="hover:bg-surface-warm rounded-control flex min-h-11 cursor-pointer items-center gap-3 px-2.5">
                  <Checkbox
                    checked={picked.has(item.id)}
                    onCheckedChange={(on) =>
                      setPicked((current) => {
                        const next = new Set(current);
                        if (on === true) next.add(item.id);
                        else next.delete(item.id);
                        return next;
                      })
                    }
                  />
                  <Glyph
                    weight="duotone"
                    className="text-accent-text size-[18px] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">{item.title}</span>
                </label>
              </li>
            );
          })}
          {list.isSuccess && items.length === 0 && (
            <li className="text-muted-foreground py-6 text-center text-[13px]">{t("pickEmpty")}</li>
          )}
        </ul>
        <FailureNotice error={list.error} />
        {problem && <ProblemNotice problem={problem} />}
        <UploadFailures failed={uploads.failed} />
        <input
          ref={picker}
          type="file"
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            if (files.length > 0) void send(files);
          }}
        />
        <DialogFooter>
          <Button
            variant="outline"
            className="sm:mr-auto"
            loading={uploads.busy}
            onClick={() => picker.current?.click()}
          >
            <UploadSimple weight="bold" aria-hidden="true" />
            {t("upload")}
          </Button>
          <Button variant="ghost" onClick={close}>
            {t("cancel")}
          </Button>
          <Button
            variant="primary"
            disabled={picked.size === 0}
            loading={addFiles.isPending}
            onClick={() => run(attach([...picked]))}
          >
            <Plus weight="bold" aria-hidden="true" />
            {t("pickAdd", { count: picked.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

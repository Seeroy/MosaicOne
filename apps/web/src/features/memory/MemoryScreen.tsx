"use client";

import { useItemTitle } from "@mosaic/ui/lib/page-title";
import { growClose, growOpen } from "@mosaic/ui/lib/grow";
import { Brain, FileText, Plus } from "@phosphor-icons/react";
import {
  getMemoryFileOptions,
  listMemoryFilesOptions,
  listMemoryFilesQueryKey,
  writeMemoryFileMutation,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Masonry, masonryCard, MasonryItem } from "@mosaic/ui/components/masonry";
import { Page, PageHeader } from "@mosaic/ui/components/page";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { useOpenItem } from "@/shared/navigation/useOpenItem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import { MemoryEditor } from "./MemoryEditor";

const NEW_PATH = /^[a-z0-9][a-z0-9 _-]*(\/[a-z0-9][a-z0-9 _-]*){0,2}\.md$/;

/** The same Markdown files the agent reads and edits (ADR-0018) */
export function MemoryScreen() {
  const t = useTranslations("memory");
  const queryClient = useQueryClient();
  const list = useQuery(listMemoryFilesOptions());
  const create = useMutation({
    ...writeMemoryFileMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listMemoryFilesQueryKey() }),
  });
  const [selected, setSelected] = useState<string | null>(null);
  // keep the file while the dialog is closing
  const [shown, setShown] = useState<string | null>(null);
  const shownRef = useRef(shown);
  shownRef.current = selected === null ? null : shown;
  const [name, setName] = useState("");
  const files = list.data?.files ?? [];
  const refused = useFieldErrors(create.error, { path: {} });
  const nameField = refused.field("path", "memory-new");
  const fileName = name.trim().endsWith(".md") ? name.trim() : `${name.trim()}.md`;
  useItemTitle(selected === null ? null : shown);
  // `?file=<path>` gives a file its own link and makes Back close it
  const item = useOpenItem("file");
  const open = (path: string): void => item.open(path);
  useEffect(() => {
    const path = item.id;
    if (path === null) {
      const current = shownRef.current;
      if (current !== null) growClose(`memory-${current}`, () => setSelected(null));
      return;
    }
    let gone = false;
    // the dialog sizes to content, so load the text first
    const load = async (): Promise<void> => {
      await queryClient.prefetchQuery(getMemoryFileOptions({ query: { path } }));
      if (gone) return;
      growOpen(`memory-${path}`, () => {
        setShown(path);
        setSelected(path);
      });
    };
    void load();
    return () => {
      gone = true;
    };
  }, [item.id, queryClient]);

  return (
    <Page>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="flex flex-col gap-2">
        <form
          ref={refused.form}
          data-tour="memory-new"
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate(
              { body: { path: fileName, content: "" } },
              {
                onSuccess: () => {
                  open(fileName);
                  setName("");
                },
              },
            );
          }}
        >
          <Input
            id="memory-new"
            {...nameField.control}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t("newPlaceholder")}
            aria-label={t("newLabel")}
            className="font-mono text-xs"
          />
          <Button
            type="submit"
            variant="primary"
            disabled={!NEW_PATH.test(fileName)}
            loading={create.isPending}
          >
            <Plus weight="bold" />
            {t("create")}
          </Button>
        </form>
        {nameField.error}
        {refused.rest && <ProblemNotice problem={refused.rest} />}
      </div>

      <FailureNotice error={list.error} />
      {list.isSuccess && files.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-12 text-center text-sm">
          <Brain weight="duotone" className="size-8" aria-hidden="true" />
          <p className="text-foreground font-medium">{t("empty")}</p>
          <p>{t("emptyHint")}</p>
        </div>
      )}
      <Masonry aria-label={t("files")}>
        {files.map((file) => (
          <MasonryItem key={file.path}>
            <button
              type="button"
              data-grow={`memory-${file.path}`}
              onClick={() => open(file.path)}
              className={masonryCard}
            >
              <span className="flex items-start gap-2">
                <FileText
                  weight="duotone"
                  className="text-accent-text mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 font-mono text-[13px] font-semibold break-all">
                  {file.path}
                </span>
              </span>
              {file.summary !== "" && (
                <span className="text-muted-foreground line-clamp-6 text-[13px] leading-relaxed break-words">
                  {file.summary}
                </span>
              )}
              <span className="text-meta flex flex-wrap items-center gap-2 font-mono text-[11px]">
                {t("size", { count: file.size })}
                {file.alwaysInContext && <Badge variant="outline">{t("alwaysShort")}</Badge>}
              </span>
            </button>
          </MasonryItem>
        ))}
      </Masonry>

      <Dialog
        open={selected !== null}
        onOpenChange={(next) => {
          if (!next) item.close();
        }}
      >
        <DialogContent
          grows
          tall
          className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto sm:max-w-2xl"
        >
          <DialogTitle className="font-mono break-all">{shown}</DialogTitle>
          {shown !== null && <MemoryEditor key={shown} path={shown} onGone={() => item.close()} />}
        </DialogContent>
      </Dialog>
    </Page>
  );
}

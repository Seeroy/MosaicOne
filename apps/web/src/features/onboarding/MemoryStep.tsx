"use client";

import {
  getMemoryFileOptions,
  listMemoryFilesOptions,
  listMemoryFilesQueryKey,
  writeMemoryFileMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Label } from "@mosaic/ui/components/ui/label";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import { Check, FileText, NotePencil, PencilSimple } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import {
  composeDrafts,
  MEMORY_QUESTIONS,
  type MemoryDraft,
  type MemoryFilePath,
  type MemoryQuestion,
} from "./memory-draft.ts";
import { useBeforeLeave } from "./leave-guard.ts";
import { MemoryFollowUp } from "./MemoryFollowUp";

/** Answers become the first memory files, saved on the way on and open to editing before that */
export function MemoryStep() {
  const t = useTranslations("onboarding.memory");
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<Partial<Record<MemoryQuestion, string>>>({});
  const [drafts, setDrafts] = useState<MemoryDraft[] | null>(null);
  const [saved, setSaved] = useState(false);
  const write = useMutation({ ...writeMemoryFileMutation(), meta: OWN_FEEDBACK });
  const build = useMutation({
    meta: OWN_FEEDBACK,
    mutationFn: async (): Promise<MemoryDraft[]> => {
      const existing: Partial<Record<MemoryFilePath, string>> = {};
      // read anew every time, a cached text would drop what was saved since
      const files = await queryClient.fetchQuery({ ...listMemoryFilesOptions(), staleTime: 0 });
      const listed = new Set(files.files.map((file) => file.path));
      for (const { file } of MEMORY_QUESTIONS) {
        if (!listed.has(file) || existing[file] !== undefined) continue;
        const loaded = await queryClient.fetchQuery({
          ...getMemoryFileOptions({ query: { path: file } }),
          staleTime: 0,
        });
        existing[file] = loaded.content;
      }
      const headings = {
        name: t("q.name.heading"),
        work: t("q.work.heading"),
        city: t("q.city.heading"),
        interests: t("q.interests.heading"),
        style: t("q.style.heading"),
        day: t("q.day.heading"),
        week: t("q.week.heading"),
      };
      const titles = { "about-me.md": t("title.about"), "routines.md": t("title.routines") };
      return composeDrafts(answers, headings, titles, existing);
    },
    onSuccess: setDrafts,
  });

  const save = async (items: readonly MemoryDraft[]): Promise<void> => {
    for (const draft of items) {
      await write.mutateAsync({
        body: {
          path: draft.path,
          content: draft.content,
          ...(draft.path === "about-me.md" && { alwaysInContext: true }),
        },
      });
    }
    await queryClient.invalidateQueries({ queryKey: listMemoryFilesQueryKey() });
    setSaved(true);
  };

  const answered = Object.values(answers).some((answer) => answer.trim() !== "");

  useBeforeLeave(async () => {
    if (saved || (!drafts && !answered)) return true;
    try {
      // the draft stays on screen when saving fails, so a second try writes the same text
      await save(drafts ?? (await build.mutateAsync()));
      return true;
    } catch {
      return false;
    }
  });

  if (saved)
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="flex items-center gap-2 text-sm">
          <Check weight="bold" className="text-success size-4" />
          {t("saved")}
        </p>
        <MemoryFollowUp />
      </div>
    );

  const error = build.error ?? write.error;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">{drafts ? t("review") : t("text")}</p>
      {drafts ? (
        <>
          {drafts.map((draft) => (
            <div key={draft.path} className="flex flex-col gap-1.5">
              <Label
                htmlFor={`draft-${draft.path}`}
                className="flex items-center gap-1.5 font-mono"
              >
                <FileText weight="duotone" className="size-4" />
                {draft.path}
              </Label>
              <Textarea
                id={`draft-${draft.path}`}
                rows={8}
                className="font-mono text-sm"
                value={draft.content}
                onChange={(event) => {
                  const content = event.target.value;
                  setDrafts(
                    drafts.map((item) => (item.path === draft.path ? { ...item, content } : item)),
                  );
                }}
              />
            </div>
          ))}
          <div className="flex gap-2">
            <Button
              loading={write.isPending}
              onClick={() => void save(drafts).catch(() => undefined)}
            >
              <Check weight="bold" />
              {t("save")}
            </Button>
            <Button variant="ghost" onClick={() => setDrafts(null)}>
              <PencilSimple weight="bold" aria-hidden="true" />
              {t("edit")}
            </Button>
          </div>
        </>
      ) : (
        <>
          {MEMORY_QUESTIONS.map(({ key }) => (
            <div key={key} className="flex flex-col gap-1.5">
              <Label htmlFor={`memory-${key}`}>{t(`q.${key}.ask`)}</Label>
              <Textarea
                id={`memory-${key}`}
                rows={2}
                value={answers[key] ?? ""}
                onChange={(event) => setAnswers({ ...answers, [key]: event.target.value })}
              />
            </div>
          ))}
          <Button
            className="self-start"
            disabled={!answered}
            loading={build.isPending}
            onClick={() => build.mutate()}
          >
            <NotePencil weight="duotone" />
            {t("build")}
          </Button>
        </>
      )}
      <FailureNotice error={error} />
    </div>
  );
}

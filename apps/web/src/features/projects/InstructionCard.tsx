"use client";

import { Check, Scroll } from "@phosphor-icons/react";
import type { Project } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { toastStore } from "@/shared/toast/toast-store";
import { SectionCard } from "./SectionCard";
import { useProject } from "./useProjects.ts";

/** Keep in sync with MAX_PROJECT_INSTRUCTION_CHARS of @mosaic/agent */
const MAX_CHARS = 8000;

export function InstructionCard({ project }: { project: Project }) {
  const t = useTranslations("projects");
  const { update } = useProject(project.id);
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? project.instruction;
  const dirty = text.trim() !== project.instruction;

  const save = (): void => {
    if (!dirty || update.isPending) return;
    update.mutate(
      { path: { id: project.id }, body: { instruction: text } },
      {
        onSuccess: () => {
          setDraft(null);
          toastStore.show(t("saved"));
        },
      },
    );
  };

  return (
    <SectionCard icon={Scroll} title={t("instruction")} hint={t("instructionHint")}>
      <Textarea
        value={text}
        maxLength={MAX_CHARS}
        aria-label={t("instruction")}
        placeholder={t("instructionPlaceholder")}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) save();
        }}
        className="min-h-36 text-sm leading-relaxed"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-meta font-mono text-[11px] tabular-nums">
          {text.length} / {MAX_CHARS}
        </span>
        <Button size="sm" disabled={!dirty} loading={update.isPending} onClick={save}>
          <Check weight="bold" aria-hidden="true" />
          {t("save")}
        </Button>
      </div>
      <FailureNotice error={update.error} />
    </SectionCard>
  );
}

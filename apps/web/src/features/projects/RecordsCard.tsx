"use client";

import { Check, Note, Tag } from "@phosphor-icons/react";
import type { Project, ProjectRecord } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { isFoundPath } from "@/features/command-palette/palette-item.ts";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { toastStore } from "@/shared/toast/toast-store";
import { SectionCard } from "./SectionCard";
import { useProject } from "./useProjects.ts";

/** Keep in sync with PROJECT_TAG_CHARS of @mosaic/agent */
const MAX_CHARS = 30;

export function RecordsCard({
  project,
  records,
  total,
}: {
  project: Project;
  records: readonly ProjectRecord[];
  total: number;
}) {
  const t = useTranslations("projects");
  const { update } = useProject(project.id);
  const [draft, setDraft] = useState<string | null>(null);
  const tag = draft ?? project.tag;
  const dirty = tag.trim() !== project.tag;

  const save = (): void => {
    if (!dirty || update.isPending) return;
    update.mutate(
      { path: { id: project.id }, body: { tag } },
      {
        onSuccess: () => {
          setDraft(null);
          toastStore.show(t("saved"));
        },
      },
    );
  };

  return (
    <SectionCard icon={Tag} title={t("records")} hint={t("recordsHint")}>
      {project.mode !== "hub" && (
        <p className="bg-accent-soft rounded-control px-3 py-2 text-[13px]">{t("recordsOff")}</p>
      )}
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <Input
          value={tag}
          maxLength={MAX_CHARS}
          aria-label={t("tag")}
          placeholder={t("tagPlaceholder")}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" size="sm" disabled={!dirty} loading={update.isPending}>
          <Check weight="bold" aria-hidden="true" />
          {t("save")}
        </Button>
      </form>
      {records.length === 0 ? (
        <p className="text-muted-foreground py-2 text-center text-[13px]">
          {project.tag === "" ? t("noTag") : t("noRecords")}
        </p>
      ) : (
        <ul className="flex flex-col" aria-label={t("records")}>
          {records.map((record) => {
            const path =
              record.path !== undefined && isFoundPath(record.path) ? record.path : undefined;
            const row = (
              <>
                <Note
                  weight="duotone"
                  className="text-accent-text size-[18px] shrink-0"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                  {record.title}
                </span>
              </>
            );
            return (
              <li
                key={`${record.module}:${record.id}`}
                className="border-border flex min-h-11 border-b last:border-b-0"
              >
                {path === undefined ? (
                  <span className="flex min-w-0 flex-1 items-center gap-2.5 py-1.5">{row}</span>
                ) : (
                  <Link
                    href={path}
                    className="hover:text-accent-text focus-visible:ring-ring rounded-small flex min-w-0 flex-1 items-center gap-2.5 py-1.5 outline-none focus-visible:ring-2"
                  >
                    {row}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {total > records.length && (
        <p className="text-muted-foreground text-xs">
          {t("moreRecords", { count: total - records.length })}
        </p>
      )}
      <FailureNotice error={update.error} />
    </SectionCard>
  );
}

"use client";

import { ArrowRight, Brain, Plus } from "@phosphor-icons/react";
import { type Project, writeMemoryFileMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { SectionCard } from "./SectionCard";
import { useProject } from "./useProjects.ts";

export function MemoryCard({ project, memory }: { project: Project; memory: string | null }) {
  const t = useTranslations("projects");
  const router = useRouter();
  const { refresh } = useProject(project.id);
  const create = useMutation({ ...writeMemoryFileMutation(), meta: OWN_FEEDBACK });
  const href = `/memory?file=${encodeURIComponent(project.memoryPath)}` as const;

  return (
    <SectionCard
      icon={Brain}
      title={t("memory")}
      action={
        memory === null ? (
          <Button
            size="sm"
            loading={create.isPending}
            onClick={() =>
              create.mutate(
                { body: { path: project.memoryPath, content: `# ${project.title}\n` } },
                {
                  onSuccess: () => {
                    void refresh();
                    router.push(href);
                  },
                },
              )
            }
          >
            <Plus weight="bold" aria-hidden="true" />
            {t("memoryCreate")}
          </Button>
        ) : (
          <Button size="sm" render={<Link href={href} />}>
            {t("memoryOpen")}
            <ArrowRight weight="bold" aria-hidden="true" />
          </Button>
        )
      }
    >
      <p className="text-meta font-mono text-xs break-all">memory/{project.memoryPath}</p>
      {memory === null ? (
        <p className="text-muted-foreground text-[13px]">{t("memoryEmpty")}</p>
      ) : (
        <p className="text-muted-foreground line-clamp-6 text-[13px] leading-relaxed break-words whitespace-pre-line">
          {memory}
        </p>
      )}
      <FailureNotice error={create.error} />
    </SectionCard>
  );
}

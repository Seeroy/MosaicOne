"use client";

import { LinkBreak, TelegramLogo } from "@phosphor-icons/react";
import {
  openProjectTopicMutation,
  type Project,
  unlinkProjectTopicMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { SectionCard } from "./SectionCard";
import { useProject } from "./useProjects.ts";

export function TelegramTopicCard({ project }: { project: Project }) {
  const t = useTranslations("projects");
  const { refresh } = useProject(project.id);
  const open = useMutation({
    ...openProjectTopicMutation(),
    meta: { success: t("topicOpened"), error: false },
    onSuccess: async () => {
      await refresh();
    },
  });
  const unlink = useMutation({
    ...unlinkProjectTopicMutation(),
    onSuccess: refresh,
    meta: { success: t("topicUnlinked"), error: false },
  });
  const path = { id: project.id };
  const error = open.error ?? unlink.error;

  return (
    <SectionCard icon={TelegramLogo} title={t("topic")} hint={t("topicHint")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground min-w-0 flex-1 text-[13px]">
          {project.telegramTopic ? t("topicOn") : t("topicOff")}
        </p>
        {project.telegramTopic ? (
          <Button size="sm" loading={unlink.isPending} onClick={() => unlink.mutate({ path })}>
            <LinkBreak weight="bold" aria-hidden="true" />
            {t("topicUnlink")}
          </Button>
        ) : (
          <Button size="sm" loading={open.isPending} onClick={() => open.mutate({ path })}>
            <TelegramLogo weight="bold" aria-hidden="true" />
            {t("topicOpen")}
          </Button>
        )}
      </div>
      <FailureNotice error={error} />
    </SectionCard>
  );
}

"use client";

import { SlidersHorizontal } from "@phosphor-icons/react";
import type { Project } from "@mosaic/api-client";
import { Segmented } from "@mosaic/ui/components/segmented";
import { useTranslations } from "next-intl";
import { ModelPicker } from "@/features/ai-settings/ModelPicker";
import { MODE_ICON, MODES } from "@/features/chats/chat-modes.ts";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { SectionCard } from "./SectionCard";
import { useProject } from "./useProjects.ts";

export function ProjectSettingsCard({ project }: { project: Project }) {
  const t = useTranslations("projects");
  const chats = useTranslations("chats");
  const { update } = useProject(project.id);
  const path = { id: project.id };

  return (
    <SectionCard icon={SlidersHorizontal} title={t("settings")} hint={t("modeHint")}>
      <Segmented
        label={chats("modeLabel")}
        value={project.mode}
        onChange={(mode) => update.mutate({ path, body: { mode } })}
        options={MODES.map((mode) => ({
          value: mode,
          icon: MODE_ICON[mode],
          label: chats(`mode.${mode}.name`),
        }))}
      />
      <p className="text-muted-foreground text-[13px]">{chats(`mode.${project.mode}.hint`)}</p>
      <ModelPicker
        value={project.model}
        onChange={(model) => update.mutate({ path, body: { model } })}
        noneLabel={chats("roleModel")}
        aria-label={t("model")}
      />
      <FailureNotice error={update.error} />
    </SectionCard>
  );
}

"use client";

import { type AgentSkill, changeSkillMutation } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { GraduationCap, Key } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { ExtensionCard } from "./ExtensionCard";
import { useRefreshExtensions } from "./useRefreshExtensions.ts";

export function SkillCard({ skill, onOpen }: { skill: AgentSkill; onOpen: () => void }) {
  const t = useTranslations("extensions.skill");
  const format = useFormatter();
  const refresh = useRefreshExtensions();
  const change = useMutation({ ...changeSkillMutation(), onSuccess: refresh, meta: OWN_FEEDBACK });
  const missing = skill.fields.filter((field) => !field.filled).length;
  return (
    <ExtensionCard
      icon={GraduationCap}
      title={skill.name}
      meta={t("updated", {
        date: format.dateTime(new Date(skill.updatedAt), { day: "numeric", month: "short" }),
      })}
      description={skill.description}
      enabled={skill.enabled}
      pending={change.isPending}
      onToggle={(enabled) => change.mutate({ path: { id: skill.id }, body: { enabled } })}
      onOpen={onOpen}
      badges={
        <>
          <Badge variant="outline">{t("files", { count: skill.files.length })}</Badge>
          {missing > 0 && (
            <Badge variant="secondary">
              <Key weight="duotone" aria-hidden="true" />
              {t("missing", { count: missing })}
            </Badge>
          )}
        </>
      }
    >
      <FailureNotice error={change.error} />
    </ExtensionCard>
  );
}

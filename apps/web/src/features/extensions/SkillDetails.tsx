"use client";

import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import {
  type AgentSkill,
  changeSkillMutation,
  updateSkillMutation,
  removeSkillMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { confirmDialog } from "@mosaic/ui/modals";
import { FloppyDisk, UploadSimple, Trash } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { type Draft, changedValues } from "./changes";
import { KeyFields } from "./KeyFields";
import { SkillFiles } from "./SkillFiles";
import { useRefreshExtensions } from "./useRefreshExtensions";

function sourceText(source: AgentSkill["source"]): string {
  switch (source.kind) {
    case "catalog":
      return `${source.catalog} · ${source.name}`;
    case "url":
      return source.url;
    case "upload":
      return source.filename;
    default:
      return source satisfies never;
  }
}

export function SkillDetails({ skill, onClose }: { skill: AgentSkill; onClose: () => void }) {
  const t = useTranslations("extensions.skill");
  const [draft, setDraft] = useState<Draft>({});
  const refresh = useRefreshExtensions();
  const change = useMutation({
    ...changeSkillMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: async () => {
      setDraft({});
      await refresh();
    },
  });
  const update = useMutation({
    ...updateSkillMutation(),
    onSuccess: refresh,
    meta: { success: t("updatedDone"), error: false },
  });
  const remove = useMutation({
    ...removeSkillMutation(),
    meta: { success: t("removed"), error: false },
    onSuccess: async () => {
      onClose();
      await refresh();
    },
  });
  const path = { id: skill.id };
  const values = changedValues(draft);
  const failed = [change, update, remove].find((item) => item.isError);

  const drop = async (): Promise<void> => {
    const sure = await confirmDialog({
      title: t("removeTitle", { name: skill.name }),
      description: t("removeText"),
      destructive: true,
    });
    if (sure) remove.mutate({ path });
  };

  return (
    <>
      <p className="bg-surface-warm rounded-small px-3 py-2 font-mono text-xs break-all">
        {sourceText(skill.source)}
      </p>
      {skill.license !== null && (
        <p className="text-muted-foreground text-sm">{t("license", { license: skill.license })}</p>
      )}
      {failed && <ProblemNotice problem={toProblem(failed.error)} />}
      {skill.fields.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">{t("keys")}</h3>
          <KeyFields fields={skill.fields} draft={draft} onChange={setDraft} />
          <Button
            variant="primary"
            className="self-end"
            disabled={Object.keys(values).length === 0}
            loading={change.isPending}
            onClick={() => change.mutate({ path, body: { values } })}
          >
            <FloppyDisk weight="duotone" aria-hidden="true" />
            {t("save")}
          </Button>
        </section>
      )}
      <SkillFiles files={skill.files} />
      <div className="border-border flex flex-wrap gap-2 border-t pt-3">
        {skill.source.kind !== "upload" && (
          <Button loading={update.isPending} onClick={() => update.mutate({ path })}>
            <UploadSimple weight="duotone" aria-hidden="true" />
            {t("update")}
          </Button>
        )}
        <Button variant="destructive" className="ml-auto" onClick={() => void drop()}>
          <Trash weight="duotone" aria-hidden="true" />
          {t("remove")}
        </Button>
      </div>
    </>
  );
}

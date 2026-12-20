"use client";

import type { Job } from "@mosaic/api-client";
import { Segmented } from "@mosaic/ui/components/segmented";
import {
  Brain,
  ChatCircle,
  ChatsCircle,
  FileText,
  Lightning,
  ListBullets,
  Sparkle,
  TextAlignLeft,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { JobDraft } from "./job-draft.ts";

const FORMATS = ["auto", "digest", "text", "file"] as const satisfies ReadonlyArray<Job["format"]>;

const FORMAT_ICONS = {
  auto: Sparkle,
  digest: ListBullets,
  text: TextAlignLeft,
  file: FileText,
} as const;

/** Where the result goes, in what shape and which model writes it */
export function JobOutputFields({
  draft,
  onChange,
}: {
  draft: JobDraft;
  onChange: (change: Partial<JobDraft>) => void;
}) {
  const t = useTranslations("jobs");
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Segmented
          label={t("form.delivery")}
          value={draft.delivery}
          onChange={(delivery) => onChange({ delivery })}
          options={[
            { value: "main", icon: ChatCircle, label: t("delivery.main") },
            { value: "chat", icon: ChatsCircle, label: t("delivery.chat") },
          ]}
          className="flex-wrap self-start"
        />
        <p className="text-muted-foreground text-sm">{t("form.deliveryHint")}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Segmented
          label={t("form.format")}
          value={draft.format}
          onChange={(format) => onChange({ format })}
          options={FORMATS.map((value) => ({
            value,
            icon: FORMAT_ICONS[value],
            label: t(`format.${value}`),
          }))}
          className="flex-wrap self-start"
        />
        <p className="text-muted-foreground text-sm">{t("form.formatHint")}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Segmented
          label={t("form.model")}
          value={draft.modelRole}
          onChange={(modelRole) => onChange({ modelRole })}
          options={[
            { value: "chat", icon: Brain, label: t("form.modelChat") },
            { value: "fast", icon: Lightning, label: t("form.modelFast") },
          ]}
          className="flex-wrap self-start"
        />
        <p className="text-muted-foreground text-sm">{t("form.modelHint")}</p>
      </div>
    </>
  );
}

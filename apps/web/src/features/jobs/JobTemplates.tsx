"use client";

import { type Job, type JobTemplateList, listJobTemplatesOptions } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Plus, Sparkle } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useJobText } from "./useJobText";

type Template = JobTemplateList["templates"][number];

/** Templates already added (by name) are hidden */
export function JobTemplates({
  jobs,
  onUse,
}: {
  jobs: readonly Job[];
  onUse: (template: Template) => void;
}) {
  const t = useTranslations("jobs.templates");
  const text = useJobText();
  const query = useQuery(listJobTemplatesOptions());
  const offered = (query.data?.templates ?? []).filter(
    (template) => !jobs.some((job) => job.title === template.title),
  );
  if (offered.length === 0) return null;

  return (
    <section aria-labelledby="job-templates" className="flex flex-col gap-3">
      <h2 id="job-templates" className="text-sm font-semibold">
        {t("title")}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {offered.map((template) => (
          <li key={template.key}>
            <Card className="h-full flex-row items-start gap-3 p-4">
              <Sparkle weight="duotone" className="size-5 shrink-0" aria-hidden="true" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-sm font-medium">{template.title}</p>
                <p className="text-muted-foreground text-xs">{text.schedule(template)}</p>
                <p className="text-muted-foreground line-clamp-2 text-xs">{template.instruction}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                aria-label={t("useNamed", { title: template.title })}
                onClick={() => onUse(template)}
              >
                <Plus weight="bold" />
                {t("use")}
              </Button>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

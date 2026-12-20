"use client";

import { confirmDialog } from "@mosaic/ui/modals";
import { Plus, Rss, Trash } from "@phosphor-icons/react";
import {
  deleteWebSourceMutation,
  listWebSourcesOptions,
  listWebSourcesQueryKey,
  updateWebSourceMutation,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { PageSection } from "@mosaic/ui/components/page-section";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { NotAllowedNote } from "@/shared/rights/NotAllowedNote";
import { useMyRights } from "@/shared/rights/useMyRights.ts";
import { AddSourceDialog } from "./AddSourceDialog";

export function SourcesScreen() {
  const t = useTranslations("sources");
  const queryClient = useQueryClient();
  const sources = useQuery(listWebSourcesOptions());
  const update = useMutation({ ...updateWebSourceMutation(), meta: OWN_FEEDBACK });
  const remove = useMutation({
    ...deleteWebSourceMutation(),
    meta: { success: t("removed"), error: false },
  });
  const [adding, setAdding] = useState(false);

  const refresh = (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: listWebSourcesQueryKey() });
  const custom = sources.data?.custom ?? [];
  const mine = useMyRights();
  const allowed = mine?.rights.webSearch === true;

  const toggle = (id: string, enabled: boolean): void => {
    update.mutate({ path: { id }, body: { enabled } }, { onSuccess: refresh });
  };

  const drop = async (id: string, title: string): Promise<void> => {
    if (
      !(await confirmDialog({
        title: t("removeTitle", { name: title }),
        description: t("removeText", { name: title }),
        destructive: true,
      }))
    )
      return;
    remove.mutate({ path: { id } }, { onSuccess: refresh });
  };

  return (
    <SettingsPage subtitle={t("intro")}>
      <FailureNotice error={sources.error} />

      <PageSection title={t("builtin")}>
        <ul className="flex flex-wrap gap-2">
          {(sources.data?.builtin ?? []).map((source) => (
            <li key={source.id}>
              <Badge variant="secondary" className="gap-1.5">
                {source.label}
                <span className="text-meta font-mono">{source.id}</span>
              </Badge>
            </li>
          ))}
        </ul>
      </PageSection>

      <PageSection
        title={t("custom")}
        actions={
          <Button variant="primary" size="sm" disabled={!allowed} onClick={() => setAdding(true)}>
            <Plus weight="bold" />
            {t("add")}
          </Button>
        }
      >
        {mine && !allowed && <NotAllowedNote code="WEB_SEARCH_NOT_ALLOWED" />}
        {sources.data && custom.length === 0 && (
          <div className="text-muted-foreground bg-surface-solid border-border rounded-card flex flex-col items-center gap-1 border border-dashed p-6 text-center text-sm">
            <p className="text-foreground font-medium">{t("empty")}</p>
            <p>{t("emptyHint")}</p>
          </div>
        )}
        <ul className="flex flex-col gap-2">
          {custom.map((source) => (
            <li
              key={source.id}
              className="bg-surface-solid border-border flex items-center gap-3 rounded-control border px-4 py-3"
            >
              <span className="bg-accent-soft text-accent-text grid size-9 shrink-0 place-items-center rounded-small">
                <Rss weight="duotone" className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {source.title} <span className="text-meta font-mono text-xs">{source.slug}</span>
                </p>
                <p className="text-meta truncate font-mono text-xs">{source.url}</p>
              </div>
              <Checkbox
                checked={source.enabled}
                aria-label={t("toggle", { name: source.title })}
                disabled={update.isPending}
                onCheckedChange={(checked) => toggle(source.id, checked === true)}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("remove")}
                title={t("remove")}
                onClick={() => void drop(source.id, source.title)}
              >
                <Trash weight="duotone" />
              </Button>
            </li>
          ))}
        </ul>
        {(update.error || remove.error) && (
          <ProblemNotice problem={toProblem(update.error ?? remove.error)} />
        )}
      </PageSection>
      <AddSourceDialog open={adding} onOpenChange={setAdding} />
    </SettingsPage>
  );
}

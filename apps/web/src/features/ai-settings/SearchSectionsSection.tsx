"use client";

import {
  listSearchSectionsOptions,
  listSearchSectionsQueryKey,
  type SearchSections,
  setSearchSectionsMutation,
} from "@mosaic/api-client";
import { PageSection } from "@mosaic/ui/components/page-section";
import { Card } from "@mosaic/ui/components/ui/card";
import {
  Brain,
  CalendarBlank,
  ChatCircle,
  ClockCountdown,
  Cube,
  Files,
  FolderSimple,
  type Icon,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { ChoiceChip } from "./ChoiceChip";

const CORE = ["chats", "projects", "artifacts", "calendar", "memory", "jobs"] as const;

const ICONS: Record<(typeof CORE)[number], Icon> = {
  chats: ChatCircle,
  projects: FolderSimple,
  artifacts: Files,
  calendar: CalendarBlank,
  memory: Brain,
  jobs: ClockCountdown,
};

/** Limits only the model answer, the plain search always sees everything */
export function SearchSectionsSection() {
  const t = useTranslations("aiSettings.searchSections");
  const locale = useLanguage();
  const queryClient = useQueryClient();
  const list = useQuery(listSearchSectionsOptions());
  const save = useMutation({
    ...setSearchSectionsMutation(),
    meta: QUIET_SUCCESS,
    onSuccess: (saved: SearchSections) =>
      queryClient.setQueryData(listSearchSectionsQueryKey(), saved),
  });
  const sections = list.data?.sections ?? [];

  const share = (id: string, shared: boolean): void => {
    const hidden = sections.filter((item) => (item.id === id ? !shared : !item.shared));
    save.mutate({ body: { hidden: hidden.map((item) => item.id) } });
  };

  return (
    <PageSection id="search-sections" title={t("title")} hint={t("hint")}>
      <FailureNotice error={list.error} />
      {sections.length > 0 && (
        <Card
          role="group"
          aria-label={t("title")}
          className="shrink-0 flex-row flex-wrap gap-2 p-4"
        >
          {sections.map((section) => {
            const core = CORE.find((item) => item === section.id);
            return (
              <ChoiceChip
                key={section.id}
                icon={core ? ICONS[core] : Cube}
                label={core ? t(core) : (section.name?.[locale] ?? section.id)}
                pressed={section.shared}
                disabled={save.isPending}
                onPress={(shared) => share(section.id, shared)}
              />
            );
          })}
        </Card>
      )}
    </PageSection>
  );
}

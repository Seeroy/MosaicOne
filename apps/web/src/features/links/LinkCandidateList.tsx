"use client";

import {
  createRecordLinkMutation,
  findLinkCandidatesOptions,
  listRecordLinksQueryKey,
  type RecordRef,
} from "@mosaic/api-client";
import { RecordGroup } from "@mosaic/ui/components/links/record-group";
import { RecordLine } from "@mosaic/ui/components/links/record-line";
import { RecordNote } from "@mosaic/ui/components/links/record-note";
import { RecordSkeleton } from "@mosaic/ui/components/links/record-skeleton";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useDebounced } from "@/shared/hooks/useDebounced.ts";
import { useLocalized } from "./useLocalized.ts";

const DEBOUNCE_MS = 200;

/** What may still be linked, grouped by kind; choosing a line links it */
export function LinkCandidateList({
  record,
  query,
  onLinked,
}: {
  record: RecordRef;
  query: string;
  onLinked: () => void;
}) {
  const t = useTranslations("links");
  const common = useTranslations("common");
  const localized = useLocalized();
  const queryClient = useQueryClient();
  const asked = useDebounced(query, DEBOUNCE_MS);
  const found = useQuery({
    ...findLinkCandidatesOptions({ query: { ...record, query: asked } }),
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
  });
  const link = useMutation({
    ...createRecordLinkMutation(),
    meta: QUIET_SUCCESS,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: listRecordLinksQueryKey({ query: record }),
      });
      onLinked();
    },
  });

  if (found.isError) {
    return (
      <ProblemNotice
        problem={toProblem(found.error)}
        actionLabel={common("retry")}
        onAction={() => void found.refetch()}
        className="mx-2"
      />
    );
  }
  if (!found.data) return <RecordSkeleton label={t("loading")} />;
  const { groups, failed } = found.data;
  return (
    <>
      {groups.length === 0 && (
        <RecordNote title={asked === "" ? t("nothingYet") : t("nothingFound")} />
      )}
      {groups.map(({ kind, records }) => (
        <RecordGroup
          key={kind.type}
          title={`${localized(kind.module.name)} · ${localized(kind.title)}`}
        >
          {records.map((item) => (
            <RecordLine
              key={item.id}
              color={kind.tile.color}
              icon={kind.icon}
              title={item.title}
              subtitle={item.subtitle}
              faded={item.muted}
              label={t("link", { title: item.title })}
              onOpen={() => {
                if (link.isPending) return;
                link.mutate({ body: { from: record, to: { type: item.type, id: item.id } } });
              }}
            />
          ))}
        </RecordGroup>
      ))}
      {failed.length > 0 && (
        <RecordNote
          title={t("failed", {
            modules: [...new Set(failed.map((kind) => localized(kind.module.name)))].join(", "),
          })}
        />
      )}
    </>
  );
}

"use client";

import { listRecordLinksOptions, type RecordRef } from "@mosaic/api-client";
import { RecordNote } from "@mosaic/ui/components/links/record-note";
import { RecordSkeleton } from "@mosaic/ui/components/links/record-skeleton";
import { RelatedSection } from "@mosaic/ui/components/links/related-section";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { LinkedRow } from "./LinkedRow";
import { LinkPickerDialog } from "./LinkPickerDialog";
import { useUnlink } from "./useUnlink.ts";

/** "Linked" in a record card: what is linked to the record, "Link with..." and unlinking */
export function RelatedBlock({ record }: { record: RecordRef }) {
  const t = useTranslations("links");
  const common = useTranslations("common");
  // the other end may have changed since this card was last open
  const links = useQuery({
    ...listRecordLinksOptions({ query: record }),
    refetchOnMount: "always",
  });
  const unlink = useUnlink(record);
  const [picking, setPicking] = useState(false);
  const items = links.data?.items;

  return (
    <RelatedSection
      title={t("title")}
      count={items?.length}
      addLabel={t("add")}
      onAdd={items === undefined ? undefined : () => setPicking(true)}
    >
      {items === undefined ? (
        links.isError ? (
          <ProblemNotice
            problem={toProblem(links.error)}
            actionLabel={common("retry")}
            onAction={() => void links.refetch()}
          />
        ) : (
          <RecordSkeleton label={t("loading")} />
        )
      ) : items.length === 0 ? (
        <RecordNote title={t("empty")} hint={t("emptyHint")} />
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.linkId}>
              <LinkedRow item={item} onUnlink={() => unlink(item)} />
            </li>
          ))}
        </ul>
      )}
      <LinkPickerDialog record={record} open={picking} onClose={() => setPicking(false)} />
    </RelatedSection>
  );
}

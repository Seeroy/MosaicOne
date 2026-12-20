"use client";

import { listMutedShareSendersOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { MutedSenderRow } from "./MutedSenderRow";
import { PageSection } from "@mosaic/ui/components/page-section";

/** People whose offers this account does not take; shown only while there is someone */
export function MutedSenders() {
  const t = useTranslations("sharing");
  const muted = useQuery(listMutedShareSendersOptions());
  const items = muted.data?.items ?? [];

  if (muted.isError) return <ProblemNotice problem={toProblem(muted.error)} />;
  if (items.length === 0) return null;
  return (
    <PageSection title={t("muted")}>
      <p className="text-muted-foreground text-sm">{t("mutedHint")}</p>
      <ul className="flex flex-col gap-2">
        {items.map((sender) => (
          <MutedSenderRow key={sender.id} sender={sender} />
        ))}
      </ul>
    </PageSection>
  );
}

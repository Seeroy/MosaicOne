"use client";

import { listExtensionCallsOptions } from "@mosaic/api-client";
import { Card } from "@mosaic/ui/components/ui/card";
import { ClockCounterClockwise } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { CallRow } from "./CallRow";
import { EmptyList } from "./EmptyList";

export function CallJournal() {
  const t = useTranslations("extensions.journal");
  const journal = useQuery(listExtensionCallsOptions());
  const calls = journal.data?.calls ?? [];
  if (journal.isError) return <ProblemNotice problem={toProblem(journal.error)} />;
  if (journal.data && calls.length === 0) {
    return <EmptyList icon={ClockCounterClockwise} title={t("empty")} hint={t("emptyHint")} />;
  }
  if (calls.length === 0) return null;
  return (
    <Card className="p-0">
      <ul className="divide-border divide-y">
        {calls.map((call) => (
          <CallRow key={call.id} call={call} />
        ))}
      </ul>
    </Card>
  );
}

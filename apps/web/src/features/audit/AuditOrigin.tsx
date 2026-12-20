"use client";

import { listRunsOptions } from "@mosaic/api-client";
import { buttonVariants } from "@mosaic/ui/components/ui/button";
import { ChatCircle, ListMagnifyingGlass } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";

export function AuditOrigin({ runId }: { runId: string }) {
  const t = useTranslations("audit.detail");
  const runs = useQuery(listRunsOptions({ query: { runId } }));
  const run = runs.data?.runs[0];
  // a cleaned up run keeps its entry, with nothing to link to
  if (runs.isSuccess && !run)
    return <p className="text-muted-foreground text-xs">{t("runGone")}</p>;
  if (!run) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/settings/runs?run=${run.id}`}
        className={buttonVariants({ variant: "secondary", size: "sm" })}
      >
        <ListMagnifyingGlass weight="duotone" />
        {t("openRun")}
      </Link>
      <Link
        href={`/c/${run.conversationId}`}
        className={buttonVariants({ variant: "secondary", size: "sm" })}
      >
        <ChatCircle weight="duotone" />
        {t("openConversation")}
      </Link>
    </div>
  );
}

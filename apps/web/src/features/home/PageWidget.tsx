"use client";

import {
  allowHomePageMutation,
  getHomePageOptions,
  getHomePageQueryKey,
  revokeHomePageMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { ArrowClockwise, ArrowSquareOut, LockSimple } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { PageAccessCard } from "@/features/pages/PageAccessCard";
import { PageFrame } from "@/features/pages/PageFrame";
import { useReviewedPage } from "@/features/pages/useReviewedPage";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";

/** so an open screen notices page edits and revoked consent */
const CHECK_MS = 30_000;

export function PageWidget({ widgetId, title }: { widgetId: string; title: string }) {
  const t = useTranslations("pages");
  const queryClient = useQueryClient();
  const path = { id: widgetId };
  const query = useQuery({
    ...getHomePageOptions({ path }),
    refetchOnMount: "always",
    refetchInterval: CHECK_MS,
  });
  const [restart, setRestart] = useState(0);
  const store = {
    onSuccess: (status: NonNullable<typeof query.data>) =>
      queryClient.setQueryData(getHomePageQueryKey({ path }), status),
    onError: () => void query.refetch(),
    meta: QUIET_SUCCESS,
  };
  const allow = useMutation({ ...allowHomePageMutation(), ...store });
  const revoke = useMutation({ ...revokeHomePageMutation(), ...store });
  const { status, outdated, showLatest } = useReviewedPage(query.data, query.isFetchedAfterMount);
  const page = status?.page;

  return (
    <Card className="grow gap-3 p-4">
      <div className="flex min-h-8 items-center gap-1">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</h2>
        {page && (
          <>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("restart")}
              title={t("restart")}
              onClick={() => setRestart((n) => n + 1)}
            >
              <ArrowClockwise weight="regular" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("open")}
              title={t("open")}
              render={<Link href={`/artifacts?open=${status.artifactId}`} />}
            >
              <ArrowSquareOut weight="regular" />
            </Button>
          </>
        )}
      </div>
      <FailureNotice error={query.error} />
      {query.isPending && (
        <div className="bg-track rounded-small h-24 animate-pulse motion-reduce:animate-none" />
      )}
      {status && !page && <p className="text-muted-foreground text-sm">{t("gone")}</p>}
      {status && page && (
        <>
          {status.access === "needed" && (
            <PageAccessCard
              status={status}
              busy={allow.isPending}
              ready={query.isFetchedAfterMount}
              outdated={outdated}
              onShowLatest={showLatest}
              onAllow={() =>
                allow.mutate({ path, body: { versionId: page.versionId, digest: status.digest } })
              }
            />
          )}
          <div className="rounded-small border-border flex min-h-80 grow flex-col overflow-hidden border">
            <PageFrame
              artifactId={status.artifactId}
              source={page.html}
              title={title}
              restart={restart}
              grant={
                status.access === "granted"
                  ? {
                      widgetId,
                      versionId: page.versionId,
                      names: status.requests.map((request) => request.as),
                    }
                  : null
              }
              onOutdated={() => void query.refetch()}
            />
          </div>
          {status.access === "granted" && (
            <p className="text-muted-foreground flex items-center gap-2 text-xs">
              <LockSimple weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">
                {t("reads", { names: status.requests.map((request) => request.tool).join(", ") })}
              </span>
              <Button
                variant="ghost"
                size="sm"
                loading={revoke.isPending}
                onClick={() => revoke.mutate({ path })}
              >
                {t("revoke")}
              </Button>
            </p>
          )}
        </>
      )}
    </Card>
  );
}

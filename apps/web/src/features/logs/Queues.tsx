"use client";

import { listQueuesOptions } from "@mosaic/api-client";
import { Stack } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";

const COUNTS = ["waiting", "active", "delayed", "failed", "completed"] as const;

/** Refreshed while the tab is open (ADR-0025) */
export function Queues() {
  const t = useTranslations("logs.queues");
  const query = useQuery({ ...listQueuesOptions(), refetchInterval: 5_000 });
  const queues = query.data?.queues ?? [];

  return (
    <div className="flex flex-col gap-3">
      <FailureNotice error={query.error} />
      {!query.isPending && queues.length === 0 && (
        <p className="text-muted-foreground py-12 text-center text-sm">{t("empty")}</p>
      )}
      {queues.map((queue) => (
        <section
          key={queue.name}
          aria-label={queue.name}
          className="bg-surface-solid rounded-card flex flex-col gap-3 p-4 shadow-sm ring-1 ring-border"
        >
          <h2 className="flex items-center gap-2 font-mono text-sm font-semibold">
            <Stack weight="duotone" className="text-accent-text size-5" />
            {queue.name}
          </h2>
          <dl className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {COUNTS.map((key) => (
              <div key={key} className="bg-surface-warm rounded-small flex flex-col px-3 py-2">
                <dt className="text-meta text-xs">{t(key)}</dt>
                <dd
                  className={`font-mono text-lg tabular-nums ${key === "failed" && queue.failed > 0 ? "text-danger" : ""}`}
                >
                  {queue[key]}
                </dd>
              </div>
            ))}
          </dl>
          {queue.failures.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm">
              {queue.failures.map((failure) => (
                <li key={failure.id} className="break-words">
                  <span className="text-meta font-mono text-xs">{failure.name} </span>
                  <span className="text-danger">{failure.reason}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

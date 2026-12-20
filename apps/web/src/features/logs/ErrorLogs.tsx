"use client";

import { Bug, ListBullets, Warning, XCircle, CaretDown } from "@phosphor-icons/react";
import { listLogsInfiniteOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { feedRow } from "@mosaic/ui/lib/feed-row";
import { Input } from "@mosaic/ui/components/ui/input";
import { Segmented } from "@mosaic/ui/components/segmented";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { Disclosure } from "@mosaic/ui/components/disclosure";
import { useStamp } from "./useStamp.ts";

export type Level = "all" | "warn" | "error";

export function ErrorLogs() {
  const t = useTranslations("logs");
  const stamp = useStamp();
  const [level, setLevel] = useState<Level>("all");
  const [search, setSearch] = useState("");
  const query = useInfiniteQuery({
    ...listLogsInfiniteOptions({
      query: {
        ...(level !== "all" && { level }),
        ...(search.trim() !== "" && { q: search.trim() }),
      },
    }),
    initialPageParam: {},
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // keep the old list between keystrokes
    placeholderData: keepPreviousData,
  });
  const rows = query.data?.pages.flatMap((page) => page.entries) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2" role="search">
        <Input
          type="search"
          className="w-56"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("search")}
          aria-label={t("search")}
        />
        <Segmented
          label={t("level.label")}
          value={level}
          onChange={setLevel}
          options={[
            { value: "all", icon: ListBullets, label: t("level.all") },
            { value: "error", icon: XCircle, label: t("level.error") },
            { value: "warn", icon: Warning, label: t("level.warn") },
          ]}
        />
      </div>
      <FailureNotice error={query.error} />
      {!query.isPending && rows.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-12 text-center text-sm">
          <Bug weight="duotone" className="size-8" aria-hidden="true" />
          <p className="text-foreground font-medium">{t("errorsEmpty")}</p>
          <p>{t("errorsEmptyHint")}</p>
        </div>
      )}
      {rows.length > 0 && (
        <Card className="px-4 md:px-5">
          <ul className="flex flex-col">
            {rows.map((row) => (
              <li
                key={row.id}
                ref={feedRow}
                className="feed-row border-border flex flex-col gap-1 border-b py-3 last:border-b-0"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={row.level === "error" ? "destructive" : "outline"}>
                    {t(`level.${row.level}`)}
                  </Badge>
                  <span className="text-meta font-mono text-xs">{stamp(row.createdAt)}</span>
                  <span className="text-meta font-mono text-xs">
                    {row.process}
                    {row.moduleId ? ` · ${row.moduleId}` : row.context ? ` · ${row.context}` : ""}
                  </span>
                  {(row.runId ?? row.requestId) && (
                    <span className="text-meta font-mono text-xs">
                      {row.runId ? `run ${row.runId}` : row.requestId}
                    </span>
                  )}
                </div>
                <p className="text-sm break-words">{row.message}</p>
                {row.stack && (
                  <Disclosure title={t("stack")} className="text-muted-foreground text-xs">
                    <pre className="bg-surface-warm rounded-small max-h-56 overflow-auto p-3 font-mono">
                      {row.stack}
                    </pre>
                  </Disclosure>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {query.hasNextPage && (
        <Button
          variant="outline"
          className="self-center"
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          <CaretDown weight="bold" aria-hidden="true" />
          {t("more")}
        </Button>
      )}
    </div>
  );
}

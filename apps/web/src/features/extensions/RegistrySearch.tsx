"use client";

import { searchMcpRegistryOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowDown, CaretRight } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import type { RegistryEntry } from "./RegistryEntryForm";
import { SearchField } from "./SearchField";

export function RegistrySearch({ onPick }: { onPick: (entry: RegistryEntry) => void }) {
  const t = useTranslations("extensions.add");
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const page = useQuery(
    searchMcpRegistryOptions({ query: { q: query, ...(cursor !== undefined && { cursor }) } }),
  );
  const servers = page.data?.servers ?? [];
  const next = page.data?.nextCursor ?? null;

  return (
    <div className="flex flex-col gap-3">
      <SearchField
        label={t("searchServers")}
        action={t("search")}
        onSearch={(text) => {
          setQuery(text);
          setCursor(undefined);
        }}
      />
      <FailureNotice error={page.error} />
      {page.isFetching && <p className="text-muted-foreground text-sm">{t("loading")}</p>}
      {!page.isFetching && page.data && servers.length === 0 && (
        <p className="text-muted-foreground text-sm">{t("nothing")}</p>
      )}
      <ul className="flex flex-col gap-1.5">
        {servers.map((entry) => {
          const startable = entry.remote !== null || entry.local !== null;
          return (
            <li key={entry.name}>
              <button
                type="button"
                disabled={!startable}
                onClick={() => onPick(entry)}
                className="border-border rounded-control hover:bg-surface-warm focus-visible:ring-ring flex w-full items-center gap-3 border px-3 py-2.5 text-left outline-none focus-visible:ring-2 disabled:opacity-60"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-medium">{entry.title}</span>
                    {entry.remote && <Badge variant="secondary">{t("remote")}</Badge>}
                    {entry.local && <Badge variant="outline">{t("local")}</Badge>}
                    {!startable && <Badge variant="outline">{t("unsupported")}</Badge>}
                  </span>
                  <span className="text-meta block truncate font-mono text-xs">{entry.name}</span>
                  <span className="text-muted-foreground line-clamp-2 text-[13px]">
                    {entry.description}
                  </span>
                </span>
                <CaretRight
                  weight="bold"
                  className="text-meta size-4 shrink-0"
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ul>
      {next !== null && (
        <Button variant="ghost" size="sm" className="self-center" onClick={() => setCursor(next)}>
          <ArrowDown weight="bold" aria-hidden="true" />
          {t("more")}
        </Button>
      )}
    </div>
  );
}

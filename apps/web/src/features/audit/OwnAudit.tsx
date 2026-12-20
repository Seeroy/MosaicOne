"use client";

import {
  exportAuditMutation,
  getAuditEntryOptions,
  getAuditStorageOptions,
  listAuditInfiniteOptions,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import {
  HardDrives,
  MagnifyingGlass,
  ArrowCounterClockwise,
  CaretDown,
} from "@phosphor-icons/react";
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { saveBlob } from "@/shared/files/save-blob";
import { useOpenItem } from "@/shared/navigation/useOpenItem";
import { AuditDetail } from "./AuditDetail";
import { AuditRow } from "./AuditRow";
import { AuditStorage } from "./AuditStorage";
import { AuditExportMenu } from "./AuditExportMenu";
import { AuditFilterBar } from "./AuditFilterBar";
import { NO_FILTERS, toAuditQuery } from "./audit-filters.ts";
import { byDay } from "./audit-view.ts";
import { useActionText } from "./useActionText.ts";

const download = (file: { filename: string; contentType: string; content: string }): void =>
  saveBlob(new Blob([file.content], { type: file.contentType }), file.filename);

/** The journal of this account */
export function OwnAudit({ switcher }: { switcher: ReactNode }) {
  const t = useTranslations("audit");
  const format = useFormatter();
  const text = useActionText();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [keeping, setKeeping] = useState(false);
  // `?entry=<id>` gives an entry its own link and makes Back close it
  const item = useOpenItem("entry");

  const listQuery = useMemo(() => toAuditQuery(filters), [filters]);

  const query = useInfiniteQuery({
    ...listAuditInfiniteOptions({ query: listQuery }),
    initialPageParam: {},
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // keep counts and list while the next filter loads
    placeholderData: keepPreviousData,
  });
  const storage = useQuery(getAuditStorageOptions());
  const exportFile = useMutation({ ...exportAuditMutation(), meta: OWN_FEEDBACK });

  const first = query.data?.pages[0];
  const rows = query.data?.pages.flatMap((page) => page.entries) ?? [];
  const listed = rows.find((entry) => entry.id === item.id);
  // an entry opened by link may be far down the list, so it is fetched alone
  const single = useQuery({
    ...getAuditEntryOptions({ path: { id: item.id ?? "" } }),
    enabled: item.id !== null && listed === undefined,
    retry: false,
  });
  const opened = item.id === null ? null : (listed ?? single.data ?? null);
  const dayTitle = (day: Date): string => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const date = format.dateTime(day, {
      day: "numeric",
      month: "long",
      ...(day.getFullYear() !== now.getFullYear() && { year: "numeric" }),
    });
    if (day.getTime() === today) return t("today", { date });
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
    return day.getTime() === yesterday ? t("yesterday", { date }) : date;
  };

  return (
    <SettingsPage
      subtitle={
        storage.data ? t("subtitleKept", { days: storage.data.retentionDays }) : t("subtitle")
      }
      actions={
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setKeeping(true)}>
            <HardDrives weight="duotone" aria-hidden="true" />
            {t("storageOpen")}
          </Button>
          <AuditExportMenu
            pending={exportFile.isPending}
            onExport={(kind) =>
              exportFile.mutate({ body: { ...listQuery, format: kind } }, { onSuccess: download })
            }
          />
        </div>
      }
    >
      {switcher}
      <FailureNotice error={single.error} />
      <FailureNotice error={query.error} />
      <FailureNotice error={exportFile.error} />

      <Card className="shrink-0 gap-0 overflow-hidden p-0">
        <AuditFilterBar
          filters={filters}
          onChange={(patch) => setFilters((state) => ({ ...state, ...patch }))}
          page={first}
        />

        {byDay(rows).map(({ day, entries }) => (
          <section key={day.getTime()} aria-label={dayTitle(day)}>
            <h2 className="border-border text-meta border-t px-4 pt-3 pb-2 text-[11px] font-semibold tracking-wide uppercase">
              {dayTitle(day)}
            </h2>
            <ul>
              {entries.map((entry) => (
                <AuditRow
                  key={entry.id}
                  entry={entry}
                  text={text}
                  onOpen={() => item.open(entry.id)}
                />
              ))}
            </ul>
          </section>
        ))}

        {query.isSuccess && rows.length === 0 && (
          <div className="border-border flex flex-col items-center gap-3 border-t px-4 py-14 text-center">
            <MagnifyingGlass weight="duotone" className="text-meta size-16" aria-hidden="true" />
            <p className="font-medium">{first?.total === 0 ? t("empty") : t("nothing")}</p>
            {first?.total === 0 ? (
              <p className="text-muted-foreground text-sm">{t("emptyHint")}</p>
            ) : (
              <Button onClick={() => setFilters(NO_FILTERS)}>
                <ArrowCounterClockwise weight="bold" aria-hidden="true" />
                {t("reset")}
              </Button>
            )}
          </div>
        )}

        {query.hasNextPage && (
          <div className="border-border flex justify-center border-t p-3">
            <Button
              variant="outline"
              loading={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              <CaretDown weight="bold" aria-hidden="true" />
              {t("more")}
            </Button>
          </div>
        )}
      </Card>

      <Dialog open={keeping} onOpenChange={setKeeping}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("storageOpen")}</DialogTitle>
          </DialogHeader>
          <AuditStorage />
        </DialogContent>
      </Dialog>
      <AuditDetail entry={opened} onClose={item.close} />
    </SettingsPage>
  );
}

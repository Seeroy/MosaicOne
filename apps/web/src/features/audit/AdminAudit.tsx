"use client";

import { listAdminAuditInfiniteOptions } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { CaretDown } from "@phosphor-icons/react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { AdminAuditRow } from "./AdminAuditRow";
import { useActionText } from "./useActionText.ts";

/** What administrators did to accounts and to the hub; never anyone's content (ADR-0074) */
export function AdminAudit({ switcher }: { switcher: ReactNode }) {
  const t = useTranslations("audit.administrators");
  const text = useActionText();
  const query = useInfiniteQuery({
    ...listAdminAuditInfiniteOptions({ query: {} }),
    initialPageParam: {},
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = query.data?.pages.flatMap((page) => page.entries) ?? [];
  return (
    <SettingsPage subtitle={t("subtitle")}>
      {switcher}
      <FailureNotice error={query.error} />
      {query.isSuccess && (
        <Card className="shrink-0 gap-0 p-0">
          {rows.length === 0 ? (
            <p className="text-muted-foreground px-4 py-6 text-center text-sm">{t("empty")}</p>
          ) : (
            <ul>
              {rows.map((entry) => (
                <AdminAuditRow key={entry.id} entry={entry} text={text} />
              ))}
            </ul>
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
      )}
    </SettingsPage>
  );
}

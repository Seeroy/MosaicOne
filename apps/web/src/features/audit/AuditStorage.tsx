"use client";

import { Trash } from "@phosphor-icons/react";
import {
  getAuditStorageOptions,
  getAuditStorageQueryKey,
  updateAuditStorageMutation,
} from "@mosaic/api-client";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { StepUpGate } from "@/features/modules/StepUpGate";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";

const CHOICES = [30, 90, 180, 365, 730, 1825, 3650] as const;
const BY_DEFAULT = "default";

/** Shortening the retention deletes history, so it asks first */
export function AuditStorage() {
  const t = useTranslations("audit.storage");
  const format = useFormatter();
  const client = useQueryClient();
  const administrator = useIsAdministrator() === true;
  const storage = useQuery(getAuditStorageOptions());
  const update = useMutation({
    ...updateAuditStorageMutation(),
    meta: INLINE_ERROR,
    onSuccess: (next) => client.setQueryData(getAuditStorageQueryKey(), next),
  });
  const [shorter, setShorter] = useState<{ retentionDays: number | null; days: number } | null>(
    null,
  );

  const data = storage.data;
  if (storage.isError) return <ProblemNotice problem={toProblem(storage.error)} />;
  if (!data) return null;

  const save = (retentionDays: number | null): void => {
    update.mutate({ body: { retentionDays } }, { onSettled: () => setShorter(null) });
  };
  const choose = (value: string): void => {
    const retentionDays = value === BY_DEFAULT ? null : Number(value);
    const days = retentionDays ?? data.defaultDays;
    if (days < data.retentionDays) setShorter({ retentionDays, days });
    else save(retentionDays);
  };
  // a saved value outside the options stays visible
  const offered = [...new Set<number>([...CHOICES, data.retentionDays])].toSorted((a, b) => a - b);

  return (
    <div className="flex flex-col gap-4">
      <Card className="gap-4 p-5">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">{t("entries")}</dt>
          <dd className="font-mono">{format.number(data.entries)}</dd>
          <dt className="text-muted-foreground">{t("oldest")}</dt>
          <dd>
            {data.oldestAt
              ? format.dateTime(new Date(data.oldestAt), { dateStyle: "medium" })
              : "—"}
          </dd>
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium">{t("keep")}</span>
          {!administrator && (
            <span className="text-sm">{t("days", { days: data.retentionDays })}</span>
          )}
        </div>
        {administrator && (
          <SelectField
            aria-label={t("keep")}
            placeholder={t("keep")}
            className="w-auto min-w-52 self-start"
            disabled={update.isPending}
            value={data.chosen ? String(data.retentionDays) : BY_DEFAULT}
            onValueChange={choose}
            options={[
              { value: BY_DEFAULT, label: t("byDefault", { days: data.defaultDays }) },
              ...offered.map((days) => ({ value: String(days), label: t("days", { days }) })),
            ]}
          />
        )}
        <p className="text-muted-foreground text-sm">{t(administrator ? "hint" : "setByAdmin")}</p>
        {update.isError && (
          <StepUpGate
            error={update.error}
            onOpened={() => update.variables && update.mutate(update.variables)}
          />
        )}
      </Card>

      <Dialog open={shorter !== null} onOpenChange={(open) => !open && setShorter(null)}>
        <DialogContent>
          {shorter && (
            <>
              <DialogHeader>
                <DialogTitle>{t("shortenTitle", { days: shorter.days })}</DialogTitle>
                <DialogDescription>{t("shortenText", { days: shorter.days })}</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="secondary" onClick={() => setShorter(null)}>
                  {t("cancel")}
                </Button>
                <Button
                  variant="destructive"
                  loading={update.isPending}
                  onClick={() => save(shorter.retentionDays)}
                >
                  <Trash weight="bold" aria-hidden="true" />
                  {t("shorten")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import {
  getUsageTargetsOptions,
  getUsageTargetsQueryKey,
  type UsageTarget,
} from "@mosaic/api-client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { Lightning, PuzzlePiece } from "@phosphor-icons/react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import type { Amount } from "./currency.ts";
import { ModuleCalls } from "./ModuleCalls";
import { type LimitScope, SpendingLimitForm } from "./SpendingLimitForm";
import { SpendingTargetRow } from "./SpendingTargetRow";

const TABLES = [
  { scope: "automation", name: "automations", icon: Lightning },
  { scope: "module", name: "modules", icon: PuzzlePiece },
] as const;

export function SpendingTargets({
  range,
  money,
  roubles,
}: {
  range: { days: number; unit?: string };
  money: (amount: Amount) => string;
  roubles: (value: number) => string;
}) {
  const t = useTranslations("usage.targets");
  const queryClient = useQueryClient();
  const query = useQuery({
    ...getUsageTargetsOptions({ query: range }),
    placeholderData: keepPreviousData,
  });
  const [editing, setEditing] = useState<{ scope: LimitScope; target: UsageTarget } | null>(null);
  const [opened, setOpened] = useState<UsageTarget | null>(null);
  if (query.isError) return <ProblemNotice problem={toProblem(query.error)} />;

  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      {TABLES.map(({ scope, name, icon: Icon }) => {
        const rows = query.data?.[name] ?? [];
        return (
          <section
            key={scope}
            aria-labelledby={`targets-${name}`}
            className="bg-surface-solid rounded-card ring-border flex flex-col gap-1 p-4 shadow-sm ring-1"
          >
            <h2 id={`targets-${name}`} className="flex items-center gap-2 font-semibold">
              <Icon weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
              {t(name)}
            </h2>
            {rows.length === 0 && !query.isPending && (
              <p className="text-muted-foreground py-3 text-sm">{t(`empty.${scope}`)}</p>
            )}
            <ul className="divide-border flex flex-col divide-y">
              {rows.map((target) => (
                <SpendingTargetRow
                  key={target.key}
                  scope={scope}
                  target={target}
                  spent={`${money(target)}${range.unit === undefined && target.unknown > 0 ? " *" : ""}`}
                  roubles={roubles}
                  onLimit={() => setEditing({ scope, target })}
                  onCalls={scope === "module" ? () => setOpened(target) : undefined}
                />
              ))}
            </ul>
          </section>
        );
      })}
      <Dialog open={opened !== null} onOpenChange={(open) => !open && setOpened(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("callsOf", { name: opened?.title ?? "" })}</DialogTitle>
          </DialogHeader>
          {opened && <ModuleCalls slug={opened.key} range={range} money={money} />}
        </DialogContent>
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("limitOf", { name: editing?.target.title ?? "" })}</DialogTitle>
          </DialogHeader>
          {editing && (
            <SpendingLimitForm
              scope={editing.scope}
              target={editing.target}
              onSaved={() => {
                setEditing(null);
                void queryClient.invalidateQueries({
                  queryKey: getUsageTargetsQueryKey().slice(0, 1),
                });
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

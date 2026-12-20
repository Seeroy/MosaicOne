"use client";

import type { ExtensionJournal } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { Check, Clock, Warning, X } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";

type Call = ExtensionJournal["calls"][number];

const STATUSES = {
  ok: { icon: Check, tone: "text-success" },
  pending: { icon: Clock, tone: "text-warn" },
  error: { icon: Warning, tone: "text-danger" },
  declined: { icon: X, tone: "text-meta" },
  expired: { icon: X, tone: "text-meta" },
  undone: { icon: X, tone: "text-meta" },
} as const;

const isStatus = (value: string): value is keyof typeof STATUSES => Object.hasOwn(STATUSES, value);

export function CallRow({ call }: { call: Call }) {
  const t = useTranslations("extensions.journal.status");
  const format = useFormatter();
  const status = isStatus(call.status) ? call.status : "error";
  const { icon: Mark, tone } = STATUSES[status];
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <Mark weight="bold" className={cn("mt-0.5 size-4 shrink-0", tone)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-mono text-xs break-all">{call.tool}</span>
          <span className={cn("text-xs", tone)}>{t(status)}</span>
        </p>
        <p className="text-muted-foreground truncate font-mono text-xs">{call.input}</p>
        {call.error !== null && (
          <p className="text-muted-foreground line-clamp-2 text-[13px]">{call.error}</p>
        )}
      </div>
      <time
        dateTime={new Date(call.createdAt).toISOString()}
        className="text-meta shrink-0 font-mono text-xs tabular-nums"
      >
        {format.dateTime(new Date(call.createdAt), {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })}
      </time>
    </li>
  );
}

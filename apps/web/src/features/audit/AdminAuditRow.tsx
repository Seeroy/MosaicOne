"use client";

import type { AdminAuditEntry } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { ShieldCheck } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import { AuditChangesToggle } from "./AuditChangesToggle";
import type { useActionText } from "./useActionText.ts";

export function AdminAuditRow({
  entry,
  text,
}: {
  entry: AdminAuditEntry;
  text: ReturnType<typeof useActionText>;
}) {
  const t = useTranslations("audit.administrators");
  const format = useFormatter();
  const at = new Date(entry.createdAt);
  const subject = entry.targetName ?? entry.resourceName;
  return (
    <li className="border-border flex gap-3 border-b px-4 py-3 last:border-b-0">
      <span className="bg-accent-soft text-accent-text rounded-small grid size-9 shrink-0 place-items-center">
        <ShieldCheck weight="duotone" className="size-5" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-1">
          <p className="min-w-0 flex-1 text-sm font-medium break-words">
            {text.title({ ...entry, moduleId: null })}
          </p>
          {entry.result === "failed" && <Badge variant="destructive">{t("failed")}</Badge>}
          <time dateTime={at.toISOString()} className="text-meta shrink-0 font-mono text-xs">
            {format.dateTime(at, {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </time>
        </div>
        <p className="text-muted-foreground text-[13px] break-words">
          {t("by", { name: entry.adminName ?? t("unknown") })}
          {subject !== null && (
            <> · {entry.targetName === null ? subject : t("account", { name: subject })}</>
          )}
        </p>
        <AuditChangesToggle changes={entry.changes} />
      </div>
    </li>
  );
}

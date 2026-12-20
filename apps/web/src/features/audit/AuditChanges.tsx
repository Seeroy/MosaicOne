"use client";

import type { AuditEntry } from "@mosaic/api-client";
import { useTranslations } from "next-intl";

const show = (value: unknown): string =>
  value === undefined || value === null || value === ""
    ? "—"
    : typeof value === "string"
      ? value
      : JSON.stringify(value);

const SIDE =
  "rounded-small min-w-0 px-2.5 py-1.5 font-mono text-xs break-words whitespace-pre-wrap";

/** Secrets show only the fact of a change */
export function AuditChanges({ changes }: { changes: AuditEntry["changes"] }) {
  const t = useTranslations("audit.detail");
  return (
    <dl className="flex flex-col gap-2 pt-1">
      {changes.map((change) => (
        <div key={change.field} className="flex flex-col gap-1">
          <dt className="text-meta font-mono text-[11px]">{change.field}</dt>
          {change.secret ? (
            <dd className="text-muted-foreground text-xs">{t("secret")}</dd>
          ) : (
            <dd className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <div className={`${SIDE} bg-[color-mix(in_oklab,var(--danger)_12%,transparent)]`}>
                <span className="sr-only">{t("from")}: </span>
                {show(change.from)}
              </div>
              <div className={`${SIDE} bg-[color-mix(in_oklab,var(--success)_12%,transparent)]`}>
                <span className="sr-only">{t("to")}: </span>
                {show(change.to)}
              </div>
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

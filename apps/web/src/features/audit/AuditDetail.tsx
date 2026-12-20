"use client";

import type { AuditEntry } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useFormatter, useTranslations } from "next-intl";
import { AuditChanges } from "./AuditChanges";
import { AuditOrigin } from "./AuditOrigin";
import { useActionText } from "./useActionText.ts";
import { isSource } from "./audit-sources.ts";

export function AuditDetail({ entry, onClose }: { entry: AuditEntry | null; onClose: () => void }) {
  const t = useTranslations("audit");
  const format = useFormatter();
  const text = useActionText();
  return (
    <Dialog open={entry !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        {entry && (
          <>
            <DialogHeader>
              <DialogTitle>{text.title(entry)}</DialogTitle>
              <DialogDescription>
                {format.dateTime(new Date(entry.createdAt), {
                  dateStyle: "medium",
                  timeStyle: "medium",
                })}
                <span className="text-meta block font-mono text-xs break-all">{entry.action}</span>
              </DialogDescription>
            </DialogHeader>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">{t("detail.result")}</dt>
              <dd>
                <Badge variant={entry.result === "failed" ? "destructive" : "secondary"}>
                  {t(`result.${entry.result}`)}
                </Badge>
                {entry.error && (
                  <span className="text-meta ml-2 font-mono text-xs">{entry.error}</span>
                )}
              </dd>
              <dt className="text-muted-foreground">{t("detail.source")}</dt>
              <dd>
                {isSource(entry.source) ? t(`source.${entry.source}`) : entry.source}
                {entry.moduleId && <span className="text-meta font-mono"> · {entry.moduleId}</span>}
              </dd>
              {entry.resourceName && (
                <>
                  <dt className="text-muted-foreground">{t("detail.resource")}</dt>
                  <dd>{entry.resourceName}</dd>
                </>
              )}
              {entry.resourceId && (
                <>
                  <dt className="text-muted-foreground">{t("detail.id")}</dt>
                  <dd className="font-mono text-xs break-all">{entry.resourceId}</dd>
                </>
              )}
              {entry.ip && (
                <>
                  <dt className="text-muted-foreground">IP</dt>
                  <dd className="font-mono text-xs">{entry.ip}</dd>
                </>
              )}
            </dl>

            {entry.agentRunId && <AuditOrigin runId={entry.agentRunId} />}

            <section aria-labelledby="audit-changes" className="flex flex-col gap-2">
              <h3 id="audit-changes" className="text-sm font-semibold">
                {t("detail.changes")}
              </h3>
              {entry.changes.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t("detail.noChanges")}</p>
              ) : (
                <AuditChanges changes={entry.changes} />
              )}
            </section>

            {entry.details !== undefined && entry.details !== null && (
              <section aria-labelledby="audit-details" className="flex flex-col gap-2">
                <h3 id="audit-details" className="text-sm font-semibold">
                  {t("detail.details")}
                </h3>
                <pre className="bg-surface-warm rounded-small max-h-48 overflow-auto p-3 font-mono text-xs">
                  {JSON.stringify(entry.details, null, 2)}
                </pre>
              </section>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

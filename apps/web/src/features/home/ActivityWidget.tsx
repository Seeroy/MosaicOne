"use client";

import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { listAuditOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations, useFormatter } from "next-intl";
import { subjectOf } from "../audit/audit-view";
import { useActionText } from "../audit/useActionText";

export function ActivityWidget() {
  const t = useTranslations("home.activity");
  const format = useFormatter();
  const text = useActionText();
  const audit = useQuery(listAuditOptions({ query: { performer: "agent", limit: 6 } }));
  if (audit.error) return <ProblemNotice problem={toProblem(audit.error)} />;
  const entries = audit.data?.entries ?? [];
  if (audit.data && entries.length === 0)
    return <p className="text-muted-foreground text-sm">{t("empty")}</p>;
  const when = (at: Date): string =>
    format.dateTime(
      at,
      at.toDateString() === new Date().toDateString()
        ? { hour: "2-digit", minute: "2-digit" }
        : { day: "numeric", month: "short" },
    );
  return (
    <ul className="flex flex-col">
      {entries.map((entry) => {
        const subject = subjectOf(entry);
        return (
          <li
            key={entry.id}
            className="border-border flex gap-3 border-t py-2.5 text-sm first:border-t-0"
          >
            <span className="text-meta w-14 shrink-0 font-mono text-xs leading-5">
              {when(new Date(entry.createdAt))}
            </span>
            <span className="min-w-0 flex-1 break-words">
              {text.title(entry)}
              {subject && <span className="text-muted-foreground">: {subject}</span>}
              {entry.result === "failed" && <span className="text-danger"> · {t("failed")}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

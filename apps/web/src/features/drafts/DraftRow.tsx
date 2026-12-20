"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Check, X, ChatCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import type { Draft } from "./useDrafts";

function draftDetail(draft: Draft): string | null {
  const preview = draft.call.preview;
  if (!preview) return null;
  switch (preview.kind) {
    case "summary":
      return preview.text;
    case "properties":
      return preview.rows.map((row) => `${row.label}: ${row.value}`).join(" · ");
    case "plan":
      return preview.steps.map((step) => step.text).join(" · ");
    case "question":
      return preview.question;
    default:
      return preview satisfies never;
  }
}

export function DraftRow({
  draft,
  busy,
  onDecide,
}: {
  draft: Draft;
  busy: boolean;
  onDecide: (approve: boolean) => void;
}) {
  const t = useTranslations("calendar.day");
  const [sure, setSure] = useState(false);
  const { kind, title, id } = draft.call;
  const detail = draftDetail(draft);
  const decidable = kind === "write" || kind === "destructive";
  return (
    <li className="border-border rounded-control flex flex-col gap-2 border p-3">
      <p className="line-clamp-2 text-sm">{title || t("draftUntitled")}</p>
      {detail !== null && detail !== title && (
        <p className="text-muted-foreground line-clamp-2 text-xs">{detail}</p>
      )}
      {sure && <p className="text-danger text-xs">{t("confirmDelete")}</p>}
      <div className="flex flex-wrap gap-1.5">
        {decidable && (
          <>
            <Button
              size="sm"
              variant={kind === "destructive" ? "destructive" : "primary"}
              loading={busy}
              onClick={() => {
                if (kind === "destructive" && !sure) setSure(true);
                else onDecide(true);
              }}
            >
              <Check weight="bold" />
              {t("approve")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              aria-describedby={`draft-${id}`}
              onClick={() => onDecide(false)}
            >
              <X weight="bold" aria-hidden="true" />
              {t("decline")}
            </Button>
          </>
        )}
        <Link
          id={`draft-${id}`}
          href={`/c/${draft.conversationId}`}
          className="text-accent-text hover:bg-surface-warm focus-visible:ring-ring rounded-control ml-auto flex h-8 items-center gap-1.5 px-2 text-xs outline-none focus-visible:ring-2"
        >
          <ChatCircle weight="duotone" className="size-4" aria-hidden="true" />
          {t("inChat")}
        </Link>
      </div>
    </li>
  );
}

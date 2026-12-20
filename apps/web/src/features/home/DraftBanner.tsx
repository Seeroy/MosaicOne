"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { ChatCircle, Check, NotePencil } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect } from "react";
import { canSaveAtOnce, useDrafts } from "@/features/drafts/useDrafts";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";

export function DraftBanner() {
  const t = useTranslations("home.banner");
  const state = useDrafts();
  const writes = state.drafts.filter(canSaveAtOnce).map((draft) => draft.call.id);
  const [newest] = state.drafts;
  const idle = state.busy.length === 0;

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      // only Enter on the page itself, not on a button or field
      if (event.key !== "Enter" || event.repeat || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.target !== document.body || writes.length === 0 || !idle) return;
      event.preventDefault();
      void state.decide(writes, true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!newest) return null;
  return (
    <Card className="border-primary gap-3 border-dashed p-4">
      <div className="flex flex-wrap items-center gap-3">
        <NotePencil weight="duotone" className="text-accent-text size-6" aria-hidden="true" />
        <p role="status" className="min-w-0 flex-1 text-[15px] font-medium">
          {t("waiting", { n: state.drafts.length })}
        </p>
        {writes.length > 0 && (
          <Button variant="primary" loading={!idle} onClick={() => void state.decide(writes, true)}>
            <Check weight="bold" />
            {t("saveAll")}
            <kbd className="font-mono text-xs opacity-70" aria-hidden="true">
              ⏎
            </kbd>
          </Button>
        )}
        <Link
          href={`/c/${newest.conversationId}`}
          className="hover:bg-surface-warm focus-visible:ring-ring rounded-control flex h-9 items-center gap-2 px-3 text-sm font-medium outline-none focus-visible:ring-2"
        >
          <ChatCircle weight="duotone" className="size-4" aria-hidden="true" />
          {t("open")}
        </Link>
      </div>
      {state.problem && <ProblemNotice problem={state.problem} />}
    </Card>
  );
}

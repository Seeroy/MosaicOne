"use client";

import { Sparkle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useDeferredValue } from "react";
import { Markdown } from "@mosaic/ui/components/chat/markdown";
import { CHAT_TEXT_CLASS } from "@/features/appearance/chat-text.ts";
import { useSmoothText } from "./useSmoothText";

export function LiveAnswer({ text, runId }: { text: string; runId: string }) {
  const t = useTranslations("chat");
  // slow devices skip frames instead of lagging on typing and scrolling
  const shown = useDeferredValue(useSmoothText(text, runId, "start"));
  return (
    <article className="flex flex-col gap-1.5">
      <header className="text-muted-foreground flex items-center gap-2 text-xs">
        <Sparkle weight="duotone" className="text-accent-text size-3.5" aria-hidden="true" />
        <span className="font-medium">{t("assistant")}</span>
      </header>
      <Markdown className={CHAT_TEXT_CLASS}>{shown}</Markdown>
    </article>
  );
}

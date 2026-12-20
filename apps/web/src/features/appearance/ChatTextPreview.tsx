"use client";

import { Markdown } from "@mosaic/ui/components/chat/markdown";
import { useTranslations } from "next-intl";
import { CHAT_TEXT_CLASS, type ChatTextSize } from "./chat-text.ts";

export function ChatTextPreview({ size }: { size: ChatTextSize }) {
  const t = useTranslations("chatText.preview");
  return (
    <figure
      data-chat-text={size}
      aria-label={t("label")}
      className="border-border bg-background rounded-control flex flex-col gap-3 border p-3.5"
    >
      <p
        className={`bg-surface-warm rounded-card rounded-br-small max-w-[85%] self-end px-4 py-2.5 leading-relaxed ${CHAT_TEXT_CLASS}`}
      >
        {t("question")}
      </p>
      <Markdown className={CHAT_TEXT_CLASS}>{t("answer")}</Markdown>
      <p
        className={`bg-surface-warm border-border-strong text-meta truncate rounded-[26px] border px-4 py-2 ${CHAT_TEXT_CLASS}`}
      >
        {t("field")}
      </p>
    </figure>
  );
}

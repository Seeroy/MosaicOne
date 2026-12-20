"use client";

import { Card } from "@mosaic/ui/components/ui/card";
import { Segmented } from "@mosaic/ui/components/segmented";
import { TextAa } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { CHAT_TEXT_SIZES } from "./chat-text.ts";
import { ChatTextPreview } from "./ChatTextPreview";
import { useChatTextSize } from "./useChatTextSize.ts";

export function ChatTextCard() {
  const t = useTranslations("chatText");
  const { size, choose } = useChatTextSize();
  return (
    <section aria-labelledby="chat-text-title">
      <Card className="gap-3 p-5">
        <div>
          <h2 id="chat-text-title" className="flex items-center gap-2 text-base font-semibold">
            <TextAa weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
            {t("title")}
          </h2>
          <p className="text-muted-foreground mt-1 text-[13px]">{t("hint")}</p>
        </div>
        <Segmented
          label={t("title")}
          value={size}
          onChange={choose}
          options={CHAT_TEXT_SIZES.map((value) => ({
            value,
            label: t(`size.${value}`),
            icon: TextAa,
          }))}
        />
        <ChatTextPreview size={size} />
      </Card>
    </section>
  );
}

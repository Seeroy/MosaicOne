"use client";

import { getCaptureOptionsOptions, getMainConversationOptions } from "@mosaic/api-client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import { CalendarBlank, ChatCircle, ListChecks } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { CaptureBar } from "@/features/chat/CaptureBar";

const ELSEWHERE = [
  { key: "event", href: "/calendar?view=day", icon: CalendarBlank },
  { key: "chat", href: "/chats", icon: ChatCircle },
  { key: "job", href: "/settings/jobs", icon: ListChecks },
] as const;

/** Creates a note, task or reminder without a model */
export function CreateDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("header.create");
  const [text, setText] = useState("");
  const options = useQuery({ ...getCaptureOptionsOptions(), enabled: open });
  const main = useQuery({ ...getMainConversationOptions(), enabled: open });
  const items = options.data?.items ?? [];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        {main.data && items.length > 0 && (
          <>
            <Textarea
              autoFocus
              rows={3}
              value={text}
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              onChange={(event) => setText(event.target.value)}
            />
            <CaptureBar
              conversationId={main.data.id}
              items={items}
              text={text}
              label={t("saveAs")}
              onSaved={() => {
                setText("");
                onOpenChange(false);
              }}
            />
          </>
        )}
        <div className="border-border grid grid-cols-3 gap-2 border-t pt-3">
          {ELSEWHERE.map(({ key, href, icon: Icon }) => (
            <Link
              key={key}
              href={href}
              onClick={() => onOpenChange(false)}
              className="bg-surface-warm border-border hover:border-border-strong rounded-control flex min-h-16 flex-col items-center justify-center gap-1 border text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
              {t(key)}
            </Link>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

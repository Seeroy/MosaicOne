"use client";

import { Play } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import type { ChatMode } from "./chat-modes.ts";
import { ModeChoice } from "./ModeChoice";
import { useConversations } from "./useConversations.ts";

export function NewChatDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const t = useTranslations("chats");
  const { create } = useConversations();
  const [mode, setMode] = useState<ChatMode>("hub");

  const submit = (): void => {
    create.mutate(
      { body: { mode } },
      {
        onSuccess: (chat) => {
          onOpenChange(false);
          onCreated(chat.id);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("newTitle")}</DialogTitle>
          <DialogDescription>{t("newHint")}</DialogDescription>
        </DialogHeader>
        <ModeChoice value={mode} onChange={setMode} />
        <FailureNotice error={create.error} />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button onClick={submit} loading={create.isPending}>
            <Play weight="bold" aria-hidden="true" />
            {t("start")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { getMainConversationOptions } from "@mosaic/api-client";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FreshnessNote } from "@/shared/freshness/FreshnessNote";
import { useScreenContext } from "./useScreenContext.ts";
import type { ModuleNavItem } from "./useModuleNav.ts";

// the panel is in every header, so the chat with markdown is loaded lazily
const ChatScreen = dynamic(() => import("@/features/chat/ChatScreen").then((m) => m.ChatScreen));

export function AskPanel({
  open,
  onOpenChange,
  modules,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modules: readonly ModuleNavItem[];
}) {
  const screen = useScreenContext(modules);
  const t = useTranslations("header");
  const main = useQuery({ ...getMainConversationOptions(), enabled: open });
  return (
    <Dialog sheet={false} open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-0 right-0 left-auto flex h-dvh max-h-dvh max-w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 sm:max-w-[440px] sm:rounded-l-xl">
        <DialogTitle className="border-border border-b px-4 py-3">{t("ask")}</DialogTitle>
        <FreshnessNote />
        <div className="min-h-0 flex-1">
          {main.data && <ChatScreen conversationId={main.data.id} screen={screen} />}
          {main.error && (
            <div className="p-4">
              <ProblemNotice problem={toProblem(main.error)} />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

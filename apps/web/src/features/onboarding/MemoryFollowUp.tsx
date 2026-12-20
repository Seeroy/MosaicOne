"use client";

import {
  createConversationMutation,
  getAiStatusOptions,
  sendMessageMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { ChatCircleDots } from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ChatScreen } from "@/features/chat/ChatScreen";
import { startedRuns } from "@/features/chat/started-runs.ts";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";

/** A regular "memory" mode chat inside the step, so writes can be undone, hidden without a model */
export function MemoryFollowUp() {
  const t = useTranslations("onboarding.memory.followUp");
  const status = useQuery(getAiStatusOptions());
  const create = useMutation({ ...createConversationMutation(), meta: OWN_FEEDBACK });
  const send = useMutation({ ...sendMessageMutation(), meta: OWN_FEEDBACK });
  const start = useMutation({
    meta: OWN_FEEDBACK,
    mutationFn: async (): Promise<string> => {
      const chat = await create.mutateAsync({ body: { mode: "memory", title: t("title") } });
      const { runId } = await send.mutateAsync({
        path: { id: chat.id },
        body: { text: t("prompt"), channel: "web", attachmentIds: [] },
      });
      startedRuns.put(chat.id, runId);
      return chat.id;
    },
  });

  if (start.data)
    return (
      <div className="border-border rounded-card h-[460px] min-w-0 overflow-hidden border">
        <ChatScreen conversationId={start.data} />
      </div>
    );
  if (status.data?.reason !== null) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-muted-foreground text-sm">{t("text")}</p>
      <Button variant="outline" loading={start.isPending} onClick={() => start.mutate()}>
        <ChatCircleDots weight="duotone" />
        {t("start")}
      </Button>
      <FailureNotice error={start.error} />
    </div>
  );
}

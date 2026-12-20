"use client";

import { regenerateAnswerMutation } from "@mosaic/api-client";
import { ArrowClockwise } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { OverLimitDialog } from "@/features/chat/OverLimitDialog";
import { startedRuns } from "@/features/chat/started-runs.ts";
import { useOverLimit } from "@/features/chat/useOverLimit.ts";
import { OWN_FEEDBACK, QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { useConversations } from "./useConversations.ts";

export function ChatRetry({
  id,
  href,
  onNavigate,
}: {
  id: string;
  href: "/chat" | "/tma" | `/c/${string}`;
  onNavigate?: (() => void) | undefined;
}) {
  const t = useTranslations("common");
  const router = useRouter();
  const { refresh } = useConversations();
  const { prompt, guard } = useOverLimit();
  const regenerate = useMutation({ ...regenerateAnswerMutation(), meta: OWN_FEEDBACK });
  const retry = useMutation({
    meta: QUIET_SUCCESS,
    mutationFn: () => guard((consent) => regenerate.mutateAsync({ path: { id }, body: consent })),
    onSuccess: (sent) => {
      if (sent === null) return;
      startedRuns.put(id, sent.runId);
      void refresh();
      onNavigate?.();
      router.push(href);
    },
  });
  return (
    <>
      <button
        type="button"
        disabled={retry.isPending}
        onClick={() => retry.mutate()}
        className="text-accent-text hover:bg-surface-warm absolute right-1.5 bottom-1 flex items-center gap-1 rounded-small px-1.5 py-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      >
        <ArrowClockwise weight="bold" className="size-3" aria-hidden="true" />
        {t("retry")}
      </button>
      <OverLimitDialog prompt={prompt} />
    </>
  );
}

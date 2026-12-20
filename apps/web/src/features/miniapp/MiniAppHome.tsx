"use client";

import { getMainConversationOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ChatScreen } from "@/features/chat/ChatScreen";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";

export function MiniAppHome({ next }: { next: Route | null }) {
  const common = useTranslations("common");
  const router = useRouter();
  const main = useQuery(getMainConversationOptions());
  // a deeper bot link lands here first to sign in
  useEffect(() => {
    if (next !== null) router.replace(next);
  }, [next, router]);
  if (main.isError && !main.data)
    return (
      <div className="p-4">
        <ProblemNotice
          problem={toProblem(main.error)}
          actionLabel={common("retry")}
          onAction={() => void main.refetch()}
        />
      </div>
    );
  if (next !== null || !main.data) return null;
  return (
    <div className="min-h-0 flex-1">
      <ChatScreen conversationId={main.data.id} />
    </div>
  );
}

"use client";

import { getMainConversationOptions, listModuleRegistryOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChatScreen } from "@/features/chat/ChatScreen";
import { useMobileTabs } from "@/features/shell/useMobileTabs.ts";
import { useModuleNav } from "@/features/shell/useModuleNav.ts";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { isLaunch, markOpened } from "./launch.ts";

export function MiniAppHome({ next }: { next: Route | null }) {
  const common = useTranslations("common");
  const router = useRouter();
  const main = useQuery(getMainConversationOptions());
  const { available, preference } = useMobileTabs("miniapp", useModuleNav());
  const modules = useQuery(listModuleRegistryOptions());
  // the chat lives at the address the Mini App opens, so only the launch goes to the chosen section
  const [launch] = useState(() => next === null && isLaunch());
  const [settled, setSettled] = useState(!launch);
  const loading = preference.isPending || modules.isPending;
  const start = preference.data?.start;
  const startHref = available.find((tab) => tab.id === start && tab.id !== "chat")?.href;
  useEffect(() => {
    if (settled || loading) return;
    markOpened();
    if (startHref === undefined) setSettled(true);
    else router.replace(startHref);
  }, [settled, loading, startHref, router]);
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
  if (next !== null || !settled || !main.data) return null;
  return (
    <div className="min-h-0 flex-1">
      <ChatScreen conversationId={main.data.id} />
    </div>
  );
}

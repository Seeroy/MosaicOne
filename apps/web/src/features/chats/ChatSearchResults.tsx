"use client";

import { searchConversationsOptions } from "@mosaic/api-client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useDeferredValue } from "react";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useMainChatPath } from "@/shared/telegram/useMiniApp";

export function ChatSearchResults({
  query,
  onNavigate,
}: {
  query: string;
  onNavigate?: (() => void) | undefined;
}) {
  const t = useTranslations("chats");
  const mainPath = useMainChatPath();
  const q = useDeferredValue(query.trim());
  const found = useQuery({
    ...searchConversationsOptions({ query: { q } }),
    staleTime: 10_000,
    // keep the old list between keystrokes
    placeholderData: keepPreviousData,
  });
  if (found.error) return <ProblemNotice problem={toProblem(found.error)} />;
  if (!found.data) return null;
  if (found.data.results.length === 0) {
    return <p className="text-muted-foreground px-3 py-2 text-[13px]">{t("nothingFound")}</p>;
  }
  return (
    <ul className="flex min-h-0 flex-col gap-0.5 overflow-y-auto" aria-label={t("found")}>
      {found.data.results.map(({ conversation, snippet }) => (
        <li key={conversation.id}>
          <Link
            href={conversation.kind === "main" ? mainPath : `/c/${conversation.id}`}
            {...(onNavigate && { onClick: onNavigate })}
            className="hover:bg-surface-warm focus-visible:ring-ring flex flex-col rounded-control px-3 py-1.5 outline-none focus-visible:ring-2"
          >
            <span className="truncate text-sm">
              {conversation.kind === "main" ? t("main") : (conversation.title ?? t("untitled"))}
            </span>
            {snippet !== null && (
              <span className="text-muted-foreground line-clamp-2 text-xs">{snippet}</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

"use client";

import { Archive, Plus } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { groupChats } from "./chat-groups.ts";
import { ChatRow } from "./ChatRow";
import { MIN_QUERY } from "./ChatSearch";
import { ChatSearchResults } from "./ChatSearchResults";
import { ChatSearchField } from "./ChatSearchField";
import { NewChatDialog } from "./NewChatDialog";
import { useConversations } from "./useConversations.ts";
import { ProjectList } from "@/features/projects/ProjectList";
import { useMainChatPath } from "@/shared/telegram/useMiniApp";
import { HoverItem, HoverList } from "@mosaic/ui/components/hover-list";

export function ChatList({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const t = useTranslations("chats");
  const pathname = usePathname();
  const router = useRouter();
  const { conversations } = useConversations();
  const archived = useConversations(true);
  const [creating, setCreating] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [query, setQuery] = useState("");
  const searching = query.trim().length >= MIN_QUERY;

  const mainPath = useMainChatPath();
  const groups = groupChats(conversations, new Date());

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="px-1 text-sm font-semibold">{t("title")}</h2>
        <Button variant="outline" size="sm" data-tour="new-chat" onClick={() => setCreating(true)}>
          <Plus weight="bold" />
          {t("new")}
        </Button>
      </div>
      <ChatSearchField value={query} onChange={setQuery} />
      {searching && <ChatSearchResults query={query} onNavigate={onNavigate} />}
      <div
        className={cn("-mx-1 flex min-h-0 flex-col overflow-y-auto px-1", searching && "hidden")}
      >
        <ProjectList onNavigate={onNavigate} />
        <HoverList>
          {groups.map((group) => (
            <section key={group.key}>
              <h3 className="text-meta px-2.5 pt-2.5 pb-1 text-[11.5px]">
                {t(`groups.${group.key}`)}
              </h3>
              <ul className="flex flex-col gap-0.5" aria-label={t(`groups.${group.key}`)}>
                {group.items.map((item) => {
                  const href = item.kind === "main" ? mainPath : (`/c/${item.id}` as const);
                  return (
                    <ChatRow
                      key={item.id}
                      item={item}
                      href={href}
                      active={pathname === href}
                      onNavigate={onNavigate}
                    />
                  );
                })}
              </ul>
            </section>
          ))}
        </HoverList>
      </div>
      {archived.conversations.length > 0 && (
        <>
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={showArchive}
            onClick={() => setShowArchive((open) => !open)}
            className="text-muted-foreground justify-start"
          >
            <Archive weight="duotone" />
            {t("archive")} · {archived.conversations.length}
          </Button>
          {showArchive && (
            <HoverList>
              <ul className="flex flex-col gap-0.5" aria-label={t("archive")}>
                {archived.conversations.map((item) => (
                  <HoverItem key={item.id} id={item.id}>
                    <Link
                      href={`/c/${item.id}`}
                      {...(onNavigate && { onClick: onNavigate })}
                      className="text-muted-foreground hover:text-foreground flex h-8 items-center rounded-control px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="truncate">{item.title ?? t("untitled")}</span>
                    </Link>
                  </HoverItem>
                ))}
              </ul>
            </HoverList>
          )}
        </>
      )}
      <NewChatDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(id) => {
          onNavigate?.();
          router.push(`/c/${id}`);
        }}
      />
    </div>
  );
}

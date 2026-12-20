"use client";

import { ChatsCircle, Plus } from "@phosphor-icons/react";
import type { ConversationListItem } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { ChatRow } from "@/features/chats/ChatRow";
import { useConversations } from "@/features/chats/useConversations.ts";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { SectionCard } from "./SectionCard";
import { HoverList } from "@mosaic/ui/components/hover-list";

export function ProjectChats({
  projectId,
  chats,
}: {
  projectId: string;
  chats: readonly ConversationListItem[];
}) {
  const t = useTranslations("projects");
  const router = useRouter();
  const { create } = useConversations();

  return (
    <SectionCard
      icon={ChatsCircle}
      title={t("chats")}
      action={
        <Button
          variant="primary"
          size="sm"
          loading={create.isPending}
          onClick={() =>
            create.mutate(
              { body: { projectId } },
              { onSuccess: (chat) => router.push(`/c/${chat.id}`) },
            )
          }
        >
          <Plus weight="bold" aria-hidden="true" />
          {t("newChat")}
        </Button>
      }
    >
      <FailureNotice error={create.error} />
      {chats.length === 0 ? (
        <div className="text-muted-foreground flex flex-col gap-1 py-4 text-center text-[13px]">
          <p className="text-foreground font-medium">{t("noChats")}</p>
          <p>{t("noChatsHint")}</p>
        </div>
      ) : (
        <HoverList>
          <ul className="-mx-2.5 flex flex-col gap-0.5" aria-label={t("chats")}>
            {chats.map((chat) => (
              <ChatRow key={chat.id} item={chat} href={`/c/${chat.id}`} active={false} />
            ))}
          </ul>
        </HoverList>
      )}
    </SectionCard>
  );
}

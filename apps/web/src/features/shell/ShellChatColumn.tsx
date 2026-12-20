"use client";

import { useTranslations } from "next-intl";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { ChatList } from "../chats/ChatList";

export function ShellChatColumn() {
  const t = useTranslations("chats");
  // on a phone the column is hidden, and the list would still load and draw there
  const shown = useMediaQuery("(min-width: 64rem)");
  return (
    <aside
      aria-label={t("title")}
      className="border-border hidden w-72 shrink-0 flex-col border-r px-3 py-3 lg:flex"
    >
      {shown && <ChatList />}
    </aside>
  );
}

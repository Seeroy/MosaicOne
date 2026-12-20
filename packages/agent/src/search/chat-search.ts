import { toLocale } from "@mosaic/i18n";
import type { Database } from "@mosaic/core";
import type { SearchHit } from "@mosaic/sdk";
import type { CoreSearchProvider } from "./hub-search.ts";
import { snippetAround } from "./snippet.ts";

const TITLES = {
  ru: { main: "Главный разговор", chat: "Чат без названия" },
  en: { main: "Main conversation", chat: "Untitled chat" },
} as const;

/** includes archived chats, excludes job talks */
export function chatSearch(prisma: Database): CoreSearchProvider {
  return {
    source: "chats",
    title: { ru: "Чаты", en: "Chats" },
    async search({ userId, query, limit, locale, triggerMessageId }) {
      const contains = { contains: query, mode: "insensitive" } as const;
      const kind: { in: Array<"main" | "chat"> } = { in: ["main", "chat"] };
      const names = TITLES[toLocale(locale)];
      const titleOf = (chat: { kind: string; title: string | null }): string =>
        chat.title ?? (chat.kind === "main" ? names.main : names.chat);
      const [chats, messages] = await Promise.all([
        prisma.conversation.findMany({
          where: { userId, kind, title: contains },
          orderBy: { updatedAt: "desc" },
          take: limit,
        }),
        prisma.message.findMany({
          where: {
            userId,
            text: contains,
            // an answer to a card is an instruction for the model, the chat does not show it
            channel: { not: "decision" },
            conversation: { kind },
            ...(triggerMessageId !== undefined && { id: { not: triggerMessageId } }),
          },
          orderBy: { id: "desc" },
          take: limit,
          include: { conversation: { select: { kind: true, title: true } } },
        }),
      ]);
      const named = chats.map((chat): SearchHit => ({
        id: chat.id,
        title: titleOf(chat),
        path: `/c/${chat.id}`,
        ref: { type: "chat.conversation", id: chat.id },
      }));
      const said = messages.map((message): SearchHit => ({
        id: message.id,
        title: titleOf(message.conversation),
        snippet: snippetAround(message.text, query),
        path: `/c/${message.conversationId}?message=${message.id}`,
        ref: { type: "chat.message", id: message.id },
      }));
      // chats named by the words come first but must not push every message out
      return [...named.slice(0, Math.ceil(limit / 2)), ...said].slice(0, limit);
    },
  };
}

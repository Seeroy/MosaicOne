"use client";

import { useTranslations } from "next-intl";
import { useMainButton } from "@/shared/telegram/useMiniApp";
import type { ChatApi } from "./useChat";
import type { DraftGroups } from "./useDraftGroups.ts";

/** The Mini App main button saves the first pending draft; returns the id of what it saves */
export function useDraftMainButton(chat: ChatApi, groups: DraftGroups): string | null {
  const t = useTranslations("chat");
  const draft = groups.units.find((unit) => unit.kind === "group" || unit.card.kind === "write");
  const draftIds =
    draft === undefined
      ? []
      : draft.kind === "group"
        ? draft.cards.map((card) => card.toolCallId)
        : [draft.card.toolCallId];
  useMainButton(
    draft === undefined
      ? null
      : {
          text: draft.kind === "group" ? t("group.approveAll") : t("saveDraft"),
          loading: draftIds.some((id) => chat.busy.has(id)),
          onClick: () =>
            draft.kind === "group"
              ? chat.decideAll(draftIds)
              : chat.decide(draft.card.toolCallId, true),
        },
  );
  return draft === undefined ? null : draft.kind === "group" ? draft.group : draft.card.toolCallId;
}

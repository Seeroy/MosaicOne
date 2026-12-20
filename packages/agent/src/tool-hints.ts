import { cardReplyOf } from "./card-reply.ts";
import { draftReplyOf, noticeReplyOf } from "./reply-notes.ts";
import { screenPathOf } from "./screen.ts";
import { groupOfScreen } from "./tool-groups.ts";

/** what besides the words of a message points at tools the run will need */
export interface ToolHints {
  texts: readonly string[];
  groups: readonly string[];
  /** tools the message speaks of by name, such as the one of a card replied to */
  tools: readonly string[];
}

export function toolHintsOf(parts: unknown): ToolHints {
  const path = screenPathOf(parts);
  const screen = path === null ? undefined : groupOfScreen(path);
  const draft = draftReplyOf(parts);
  const notice = noticeReplyOf(parts);
  const card = cardReplyOf(parts);
  return {
    texts: notice ? [notice.title, notice.body] : [],
    groups: [draft?.module, screen].filter((group) => group !== undefined),
    tools: card ? [card.tool] : [],
  };
}

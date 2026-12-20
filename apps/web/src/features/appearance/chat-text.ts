import type { ChatText } from "@mosaic/api-client";

export type ChatTextSize = ChatText["size"];

export const CHAT_TEXT_SIZES = [
  "small",
  "medium",
  "large",
  "xlarge",
  "xxlarge",
] as const satisfies readonly ChatTextSize[];

export const DEFAULT_CHAT_TEXT: ChatTextSize = "medium";

/** The class of a text that follows the chosen size, inside an element with data-chat-text */
export const CHAT_TEXT_CLASS = "text-(length:--chat-text)";

import type { Transformer } from "grammy";

/** Methods that put text with links in front of the owner; a preview would make Telegram fetch the address */
const SHOWS_TEXT: ReadonlySet<string> = new Set([
  "sendMessage",
  "editMessageText",
  "sendRichMessage",
  "sendMessageEphemeralForCallback",
  "sendRichMessageEphemeralForCallback",
  "editEphemeralMessageText",
]);

/** A link that came from a page or a note must not be opened by the preview crawler of Telegram, so no message gets one */
export const noLinkPreviews: Transformer = (previous, method, payload, signal) =>
  previous(
    method,
    SHOWS_TEXT.has(method) && !("link_preview_options" in payload)
      ? { ...payload, link_preview_options: { is_disabled: true } }
      : payload,
    signal,
  );

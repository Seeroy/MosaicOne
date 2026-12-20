import type { Locale } from "@mosaic/i18n";
import type { BotLinks } from "../links.ts";
import type { CapturePort } from "../ports/capture.ts";
import type { ChatPort } from "../ports/chat.ts";
import type { DraftPort } from "../ports/drafts.ts";
import type { ForwardedItem, ForwardPort } from "../ports/forwards.ts";
import type { ModuleCommandPort } from "../ports/notifications.ts";
import type { LiveReplyOptions } from "../stream.ts";

export interface ChatChannelOptions extends BotLinks {
  chat: ChatPort;
  /** saving without a model; without it a failed answer is only explained */
  capture?: CapturePort | undefined;
  /** the choice under messages forwarded without a comment; without it they go to the agent */
  forwards?: ForwardPort | undefined;
  /** a module draft the owner changed by replying to its card is shown again through it */
  drafts?: DraftPort | undefined;
  /** the commands of modules, which /help lists after its own */
  moduleCommands?: ModuleCommandPort | undefined;
  /** the bytes of a file by the path getFile gave; the bot token stays inside the bot */
  download(filePath: string): Promise<Uint8Array>;
  locale?: Locale | undefined;
  live?: LiveReplyOptions | undefined;
  log?: ((message: string) => void) | undefined;
  /** the state kept between updates; one per bot, so the handlers of both languages see the same */
  state?: ChatState | undefined;
  /** how long the next photo of an album is waited for */
  albumWaitMs?: number | undefined;
}

export interface AlbumItem {
  messageId: number;
  id: string;
  name: string;
  mime: string;
  caption: string;
}

export interface ChatState {
  /** the runs that stream as drafts, so the native stop button of a draft finds its run */
  drafts: Map<string, string>;
  /** the files of albums that are still arriving, one update per file */
  albums: Map<string, { items: AlbumItem[]; timer: ReturnType<typeof setTimeout> }>;
  /** the runs being told to the chat or waiting for their turn */
  relayed: Set<string>;
  /** forwarded messages that are still arriving, one update per message */
  forwards: Map<string, { items: ForwardedItem[]; timer: ReturnType<typeof setTimeout> }>;
  /** when the owner last wrote something of their own, in Telegram seconds, by chat and topic */
  wrote: Map<string, number>;
}

export const createChatState = (): ChatState => ({
  drafts: new Map(),
  albums: new Map(),
  relayed: new Set(),
  forwards: new Map(),
  wrote: new Map(),
});

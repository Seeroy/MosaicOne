import { DEFAULT_LOCALE, type Locale } from "@mosaic/i18n";
import type { Api } from "grammy";
import { errorMarkdown } from "../errors.ts";
import type { ChatPort } from "../ports/chat.ts";
import { botTexts } from "../texts.ts";
import type { ViewDeps } from "../views.ts";
import { type ChatChannelOptions, type ChatState, createChatState } from "./options.ts";

export type Texts = ReturnType<typeof botTexts>;

/** What every handler of the chat works with */
export interface ChatScope {
  options: ChatChannelOptions;
  chat: ChatPort;
  texts: Texts;
  locale: Locale;
  state: ChatState;
  log(message: string): void;
  explain(code: string | undefined, params?: Record<string, string | number>): string;
  /** work the update does not wait for */
  background(work: Promise<unknown>): void;
  viewDeps(api: Api): ViewDeps;
}

export function chatScope(options: ChatChannelOptions): ChatScope {
  const texts = botTexts(options.locale);
  const { chat } = options;
  const log = options.log ?? ((): void => undefined);
  const locale = options.locale ?? DEFAULT_LOCALE;
  return {
    options,
    chat,
    texts,
    locale,
    log,
    state: options.state ?? createChatState(),
    explain: (code, params) => errorMarkdown(locale, code ?? "INTERNAL", params),
    background(work) {
      work.catch((error: unknown) => {
        log(`chat relay failed: ${error instanceof Error ? error.message : String(error)}`);
      });
    },
    viewDeps: (api) => ({ api, chat, texts, links: options, log }),
  };
}

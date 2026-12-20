import type { CaptureOutcome } from "./capture.ts";
import type { IncomingFile } from "./chat.ts";

/** One forwarded message as the bot keeps it until the owner chooses; files stay in Telegram till then */
export interface ForwardedItem {
  messageId: number;
  /** the words of the message or the caption of its file */
  text: string;
  file?: { id: string; name: string; mime: string } | undefined;
  speech?: { id: string; name: string; mime: string; seconds: number } | undefined;
}

export type ForwardSave = "note" | "task";
/** `read` hands the forwarded words to the agent as data */
export type ForwardAction = ForwardSave | "read";

/** A forwarded item whose files are already downloaded */
export interface FetchedForward {
  text: string;
  files: readonly IncomingFile[];
  speech: ReadonlyArray<{
    audio: IncomingFile;
    telegramFileId: string;
    durationSeconds: number;
    caption?: string | undefined;
  }>;
}

/** The choice under forwarded messages; the owner is the verified sender, a token is only a pointer */
export interface ForwardPort {
  /** keeps what was forwarded; null when there is nothing to choose and it goes to the agent */
  offer(
    telegramId: bigint,
    items: readonly ForwardedItem[],
  ): Promise<{ token: string; actions: readonly ForwardAction[] } | null>;
  /** takes the kept messages, so two presses do not act twice; null for a foreign or used token */
  take(telegramId: bigint, token: string): Promise<readonly ForwardedItem[] | null>;
  /** puts them back after an action that did nothing */
  restore(telegramId: bigint, token: string, items: readonly ForwardedItem[]): Promise<void>;
  /** saves without a model, through the module of the chosen kind */
  save(telegramId: bigint, as: ForwardSave, forwarded: FetchedForward): Promise<CaptureOutcome>;
}

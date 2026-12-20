/** Why no model will answer; `failed` is a model that was asked and did not */
export type NoAiReason = "disabled" | "not_configured" | "limit_shared" | "failed";

/** What a quick capture can become */
export type CaptureItem = "note" | "task" | "reminder";

export type CapturePreset = "evening" | "hour" | "tomorrow" | "week";

export type CaptureOutcome =
  | {
      kind: "saved";
      item: CaptureItem;
      toolCallId: string;
      undoable: boolean;
      title: string;
      /** the day or the moment, already worded for the owner; null when there is none */
      when: string | null;
    }
  /** a reminder without a readable time: `token` names the kept text */
  | { kind: "needs_date"; token: string; title: string }
  /** a foreign, used or expired token */
  | { kind: "gone" }
  | { kind: "rejected"; code: string };

/** Saving without a model; the owner is the verified sender, a token is only a pointer */
export interface CapturePort {
  save(telegramId: bigint, item: CaptureItem, text: string): Promise<CaptureOutcome>;
  choose(telegramId: bigint, token: string, item: CaptureItem): Promise<CaptureOutcome>;
  schedule(telegramId: bigint, token: string, preset: CapturePreset): Promise<CaptureOutcome>;
  /** a text that may be the date a reminder waits for; null when nothing waits, `unread` when it is no date */
  dated(
    telegramId: bigint,
    text: string,
  ): Promise<CaptureOutcome | { kind: "unread"; token: string } | null>;
  cancel(telegramId: bigint, token: string): Promise<void>;
  /** keeps a text whose run failed for lack of a model; the token goes under the buttons */
  keep(telegramId: bigint, text: string): Promise<string>;
}

import type { Locale } from "@mosaic/i18n";
import type { AskMessage } from "./asks.ts";
import type { ChatEvent, ShownView } from "./chat-events.ts";
import type { ModuleErrorWords } from "../errors.ts";
import type { DraftCard } from "./drafts.ts";

export type SnoozePreset = "15m" | "1h" | "tomorrow";

export interface SnoozePort {
  /** `until` is already formatted in the owner's time zone; null when the notification is not theirs or gone */
  snooze(
    telegramId: bigint,
    notificationId: string,
    preset: SnoozePreset,
  ): Promise<{ until: string } | null>;
}

/** What the api sends for a notification that carries buttons (ADR-0031) */
export type InteractiveDelivery =
  | { kind: "drafts"; cards: readonly DraftCard[] }
  | { kind: "ask"; ask: AskMessage }
  /** what finished after its answer did, such as a slow picture */
  | { kind: "artifact"; artifactId: string; caption: string }
  | {
      kind: "result";
      message: { title: string; body: string; notificationId?: string | undefined };
      views: readonly ShownView[];
      /** files made along the way, sent after the message */
      artifactIds?: readonly string[] | undefined;
      /** writes that wait for the owner, drawn as cards of the agent */
      cards: ReadonlyArray<Extract<ChatEvent, { type: "tool.pending" }>>;
    };

/** What came of a button under a notification of a module */
export type NotificationActionOutcome =
  /** `undoId` offers "Undo" */
  | { outcome: "done"; undoId?: string | undefined }
  /** the action has changed the notification itself, as a timer does: this is what it says now */
  | { outcome: "rewritten"; title: string; body: string; actions: unknown; version: string }
  /** the write policy wants a yes: the card of the draft */
  | { outcome: "confirm"; card: DraftCard }
  | { outcome: "failed"; code: string; words?: ModuleErrorWords | undefined }
  | { outcome: "gone" };

export interface NotificationActionPort {
  /** `index` points into the buttons the notification stored; nothing else of the press is trusted */
  run(
    telegramId: bigint,
    notificationId: string,
    index: number,
  ): Promise<NotificationActionOutcome>;
  undo(telegramId: bigint, actionId: string): Promise<boolean>;
  /** the rewritten version is on the screen as this message */
  delivered(
    telegramId: bigint,
    notificationId: string,
    version: string,
    messageId: number,
  ): Promise<void>;
}

/** What came of a command a module registered */
export type ModuleCommandOutcome =
  | { outcome: "reply"; text: string }
  | { outcome: "done"; undoId?: string | undefined }
  | { outcome: "confirm"; card: DraftCard }
  | { outcome: "failed"; code: string; words?: ModuleErrorWords | undefined };

export interface ModuleCommandGroup {
  name: Record<Locale, string>;
  commands: ReadonlyArray<{ command: string; description: Record<Locale, string> }>;
}

export interface ModuleCommandPort {
  /** what the active modules add to the menu of the bot */
  menu(): ReadonlyArray<{ command: string; description: Record<Locale, string> }>;
  /** the commands of the modules this sender has, module by module, for /help */
  helpFor(telegramId: bigint): Promise<readonly ModuleCommandGroup[]>;
  /** null when no module has the command, so the message goes on to the chat */
  run(telegramId: bigint, command: string, args: string): Promise<ModuleCommandOutcome | null>;
}

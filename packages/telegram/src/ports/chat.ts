import type { Refusal } from "./access.ts";
import type { WidgetTheme } from "@mosaic/renderer";
import type { ChatArtifact } from "./artifacts.ts";
import type { CaptureOutcome, NoAiReason } from "./capture.ts";
import type {
  ActionToken,
  ChatEvent,
  HomePin,
  PinResult,
  PressResult,
  ShownView,
} from "./chat-events.ts";
import type { DraftCard } from "./drafts.ts";
import type { UsagePort } from "./usage.ts";

/** How the conversation the bot talks in asks before writes */
export interface ActiveConfirmation {
  conversationId: string;
  level: ChatConfirmation;
  /** the owner's setting for the "ask" level: reversible writes wait as well */
  askBeforeWrite: boolean;
}

/** How much a conversation asks before the agent writes (ADR-0047) */
export type ChatConfirmation = "ask" | "auto" | "auto_plus";

/** Where the words of a message come from */
export interface MessageOrigin {
  /** forwarded from somebody else: "auto" keeps its cards for what they ask */
  forwarded?: boolean | undefined;
  /** the message of the private chat these words reply to */
  repliedTo?: number | undefined;
  /** the message of the private chat these words are, so that an edit of it can be followed */
  messageId?: number | undefined;
}

/** A run the chat still owes the owner, found after the process that was telling it is gone */
export interface OwedRun {
  runId: string;
  /** it has not started, so nothing is shown before it does */
  queued: boolean;
  /** the owner's words that started it */
  source?: string | undefined;
  /** the message the answer was being edited into, taken over */
  placeholder?: number | undefined;
  /** the topic of a project the answer belongs in */
  topicThreadId?: number | undefined;
}

/** What an edit of a message of the owner did */
export type EditOutcome =
  | { kind: "unchanged" }
  /** the run had not started, it will read the new words */
  | { kind: "updated" }
  /** the answer being written is stopped and a new one follows it */
  | { kind: "restarted"; runId: string }
  /** the answer has ended, or the message is not one whose edit can be followed */
  | { kind: "late" };

export type SendOutcome =
  | {
      kind: "started";
      runId: string;
      /** an earlier run of the conversation is going, this one answers after it */
      queued?: boolean | undefined;
      /** what a voice message said, to show it back to the owner */
      transcript?: string | undefined;
      /** set when a long silence made this message start a new part of the main conversation */
      freshPartId?: string | undefined;
    }
  | { kind: "busy" }
  /** no model can answer: the text is kept and offered as a note, a task or a reminder */
  | { kind: "no_ai"; reason: NoAiReason; token: string; transcript?: string | undefined }
  /** a spending limit is used up: the request waits under `token` until the owner agrees to pay for it */
  | { kind: "over_limit"; token: string; costRub: number | null; transcript?: string | undefined };

/** An older part of the main conversation goes on; `since` is the day it began, worded for the owner */
export interface ContinuedPart {
  /** null when the part was the current one already */
  since: string | null;
  /** the bot was in another chat and returned to the main conversation */
  backToMain: boolean;
}

export type FreshPart =
  | { kind: "started"; partId: string }
  /** nothing was said since the last new one */
  | { kind: "already" }
  /** an answer is still being written */
  | { kind: "busy" };

/** What came of the answer to "the limit is used up, answer anyway?" */
export type SpendDecision = MediaOutcome | { kind: "dropped" } | { kind: "gone" };

export type VoiceReply =
  /** `summarized`: the answer was long, what is spoken is its summary */
  { kind: "audio"; audio: Uint8Array; summarized: boolean } | { kind: "failed"; code: string };

/** A file Telegram handed the bot, already downloaded */
export interface IncomingFile {
  fileName: string;
  mime: string;
  bytes: Uint8Array;
}

/** What came of a file or a voice message: it started a run, or it was refused with a code of the error catalog */
export type MediaOutcome =
  | SendOutcome
  | { kind: "rejected"; code: string; params?: Refusal["params"] }
  /** voice arrived but no `voice` role is set up */
  | { kind: "no_voice" }
  /** a voice message that cannot be transcribed was kept as a note */
  | { kind: "captured"; outcome: CaptureOutcome };

/**
 * `unarmed`: a deletion runs only from the second button shortly after the first (ADR-0064).
 * `refused`: the call cannot run now and its card keeps waiting
 */
export interface DecisionResult {
  outcome: "ok" | "declined" | "error" | "gone" | "unarmed" | "refused";
  /** for `error` and `refused`: a code of the error catalog */
  code?: string | undefined;
  /** what the texts of the code name */
  params?: Record<string, string | number | boolean> | undefined;
  /** the artifact the confirmed call made or changed */
  artifactId?: string | undefined;
  /** a plan decision or an answer starts a run that carries on */
  continuationRunId: string | null;
  /** the run that carries on waits for an earlier one */
  continuationQueued?: boolean | undefined;
}

/** What "Yes to all" did, one result for every call that still waited */
export interface GroupDecision {
  results: Array<DecisionResult & { title: string; toolCallId: string }>;
}

/** takes the verified Telegram id, no user id ever travels in callback data */
export interface ChatPort extends UsagePort {
  /** the message goes to the main conversation, or to the chat /new started, as channel `telegram` */
  send(telegramId: bigint, text: string, origin?: MessageOrigin): Promise<SendOutcome>;
  /** photos and documents with an optional caption: stored as artifacts, attached to the message */
  sendFiles(
    telegramId: bigint,
    input: { text: string; files: readonly IncomingFile[] } & MessageOrigin,
  ): Promise<MediaOutcome>;
  /** transcribed with the voice role, only text and file id are kept */
  sendVoice(
    telegramId: bigint,
    input: {
      audio: IncomingFile;
      telegramFileId: string;
      durationSeconds: number;
      /** what the owner wrote under an audio file; the transcript follows it */
      caption?: string;
    } & MessageOrigin,
  ): Promise<MediaOutcome>;
  /** the owner edited the words of a message, or the caption of a file */
  edit(telegramId: bigint, messageId: number, text: string): Promise<EditOutcome>;
  /** an artifact of this owner as a file for the chat; a foreign id is `gone` */
  artifact(telegramId: bigint, artifactId: string): Promise<ChatArtifact>;
  /** the answer of the run read aloud, or null when the settings and the question do not call for it */
  voiceReply(telegramId: bigint, runId: string): Promise<VoiceReply | null>;
  /** whether the answer of this run is still the last one and changed nothing */
  canRegenerate(telegramId: bigint, runId: string): Promise<boolean>;
  regenerate(telegramId: bigint, runId: string): Promise<MediaOutcome>;
  /** runs or drops a request that waited for the owner to agree to spend past a limit */
  confirmSpend(telegramId: bigint, token: string, approve: boolean): Promise<SpendDecision>;
  /** events of a run of this owner; the returned function stops listening */
  follow(
    telegramId: bigint,
    runId: string,
    onEvent: (event: ChatEvent) => void,
  ): Promise<() => Promise<void>>;
  /** stops the run, or the one that is going in the current conversation when `runId` is null */
  stop(telegramId: bigint, runId: string | null): Promise<boolean>;
  /** `second`: the press came from the button that follows the first one on a deletion */
  decide(
    telegramId: bigint,
    toolCallId: string,
    approve: boolean,
    options?: { second: boolean },
  ): Promise<DecisionResult>;
  /** confirms every write of one group that still waits */
  decideGroup(telegramId: bigint, group: string): Promise<GroupDecision>;
  /** the writes of one group that still wait, to be shown one by one */
  groupCards(
    telegramId: bigint,
    group: string,
  ): Promise<Array<Extract<ChatEvent, { type: "tool.pending" }>>>;
  /** the first press on a deletion; false when no deletion of the sender waits there */
  arm(telegramId: bigint, toolCallId: string): Promise<boolean>;
  /** what a run replaced because the owner's message was a reply to a card */
  replacedBy(telegramId: bigint, runId: string): Promise<Replaced>;
  /** the answer is the positions of options the card offered, never their text */
  answer(
    telegramId: bigint,
    toolCallId: string,
    optionIndexes: readonly number[],
  ): Promise<DecisionResult>;
  undo(telegramId: bigint, toolCallId: string): Promise<"ok" | "expired" | "gone">;
  switchChat(telegramId: bigint, target: "new" | "main"): Promise<void>;
  /** whether the update being handled was written in the topic of a project */
  inProjectTopic?(telegramId: bigint): Promise<boolean>;
  /** the conversation a message would go to and how it asks; null when nobody owns the id */
  activeConfirmation(telegramId: bigint): Promise<ActiveConfirmation | null>;
  /** the owner's press of "ask before any write" */
  setAskBeforeWrite(telegramId: bigint, on: boolean): Promise<void>;
  /** the owner's press of a level button; false when the conversation is not theirs */
  setConfirmation(
    telegramId: bigint,
    conversationId: string,
    level: ChatConfirmation,
  ): Promise<boolean>;
  /** the level of the conversation this run answered in */
  confirmationOfRun(telegramId: bigint, runId: string): Promise<ChatConfirmation>;
  /** the messages of the private chat that belong to a run, the owner's and the answer's */
  keepRunMessages(telegramId: bigint, runId: string, messageIds: readonly number[]): Promise<void>;
  /** the message of the private chat that shows the card of a call */
  keepCard(telegramId: bigint, toolCallId: string, messageId: number): Promise<void>;
  /** the chat owes the owner how this run ends, also after a restart */
  expectRun(telegramId: bigint, runId: string): Promise<void>;
  /** the message the answer of the run is being edited into */
  runPlaced(telegramId: bigint, runId: string, messageId: number): Promise<void>;
  /** the chat gave up waiting; the run is still owed and may be picked up again */
  releaseRun(telegramId: bigint, runId: string): Promise<void>;
  /** the chat has shown how the run ended, so nothing about it is owed */
  runEnded(telegramId: bigint, runId: string): Promise<void>;
  /** a reply to a message: goes on with its part of the main conversation; null when nothing changed */
  continueFrom(telegramId: bigint, messageId: number): Promise<ContinuedPart | null>;
  /** a new part of the main conversation by hand */
  startFresh(telegramId: bigint): Promise<FreshPart>;
  /** joins a new part with the one before it */
  rejoinPart(telegramId: bigint, partId: string): Promise<"ok" | "gone">;

  /** the switch of that user; asked before every widget and draft, off unless they turned it on */
  widgetsEnabled(telegramId: bigint): Promise<boolean>;
  /** the colours of the owner's theme for widgets; undefined while the built-in one is on */
  widgetTheme(telegramId: bigint): Promise<WidgetTheme | undefined>;
  /** remembers which action each token of a sent view stands for, bound to the owner */
  keepActions(telegramId: bigint, sourceId: string, actions: readonly ActionToken[]): Promise<void>;
  /** runs the action behind a token under the write policy; a token of someone else is `gone` */
  press(telegramId: bigint, token: string): Promise<PressResult>;
  keepWidget(
    telegramId: bigint,
    widget: { sourceId: string; chatId: number; messageId: number },
  ): Promise<void>;
  widgetsOf(
    telegramId: bigint,
    sourceId: string,
  ): Promise<ReadonlyArray<{ chatId: number; messageId: number }>>;
  /** the view whose button made this call, null for every other call */
  viewBehind(telegramId: bigint, toolCallId: string): Promise<ShownView | null>;
  /** keeps a shown view on the main screen; a call of someone else is `gone` */
  pinView(telegramId: bigint, sourceId: string): Promise<PinResult>;
  unpinView(telegramId: bigint, pin: HomePin): Promise<void>;
}

export interface Replaced {
  /** messages whose buttons belong to a card that was replaced */
  stale: readonly number[];
  /** the changed module draft, shown anew */
  draft: DraftCard | null;
}

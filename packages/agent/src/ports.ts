import type { UsageTotals } from "@mosaic/ai";
import type { ArtifactKind } from "@mosaic/artifacts";
import type { ModuleGuide, ToolKind, ToolLabel } from "@mosaic/sdk";
import type { ContextReport } from "./context.ts";
import type { AgentEvent, RunStatus } from "./events.ts";
import type { Plan } from "./plan.ts";
import type { AgentPreview } from "./preview.ts";
import type { ToolGroup } from "./tool-groups.ts";
import type { ToolView } from "./views.ts";

/** `plan` and `ask` exist only in the core: they are not writes, they pause or steer the run */
export type AgentToolKind = ToolKind | "plan" | "ask";

/** A tool as the model and the policy see it, wherever it lives: the core or an installed module */
export interface ToolSpec {
  name: string;
  description: string;
  /** the action in the owner's words, what the interface shows instead of the name */
  label: ToolLabel;
  kind: AgentToolKind;
  /** a write that runs at once with an "Undo" window */
  reversible: boolean;
  /** a read of a module that leaves nothing behind (ADR-0063) */
  lookup?: boolean | undefined;
  /** a write the owner allowed to run without a card and without "Undo": a server with asking switched off */
  unconfirmed?: boolean | undefined;
  /** a write that keeps its card in "auto" too, such as running a script (ADR-0047) */
  keepsCard?: boolean | undefined;
  /** a write that keeps its card at every level, "auto+" included, such as starting a background task (ADR-0051) */
  alwaysAsks?: boolean | undefined;
  /** a write that can go into what another account shared: a card at every level, run with the grant opened (ADR-0079) */
  sharesWrite?: boolean | undefined;
  /** a write the owner asks for in so many words: in "auto" only foreign content in their last message or in this run keeps its card (ADR-0084) */
  ownWordsDecide?: boolean | undefined;
  /** what the call returns was written by somebody else: a page, a document, another server */
  bringsContent?: boolean | undefined;
  /** the model needs what the call returned, so a confirmed card hands the result back to the conversation */
  reportsBack?: boolean | undefined;
  /** JSON Schema of the input */
  inputSchema: Record<string, unknown>;
  /** the part of the core or the server it is loaded with; a module tool is grouped by its name */
  group?: string | undefined;
  /** a tool that speaks of other groups, worded without the hidden ones; null: nothing to offer */
  narrow?(hidden: (group: string) => boolean): ToolSpec | null;
}

export interface ToolCallContext {
  userId: string;
  locale: string;
  timeZone: string;
  /** the owner's message the run answers */
  triggerMessageId?: string | undefined;
  /** set when a decided card runs its tool: the run that made the card */
  runId?: string | undefined;
  /** set when a decided card runs its tool: the pin its preview carried */
  pin?: string | undefined;
}

/** The agent knows tools only through this; modules plug in behind it */
export interface ToolHost {
  list(): ToolSpec[];
  find(name: string): ToolSpec | undefined;
  run(name: string, input: unknown, context: ToolCallContext): Promise<unknown>;
  /** the line of the tool about this call; null when it words none, absent on a host whose tools never do */
  summary?(name: string, input: unknown, context: ToolCallContext): Promise<string | null>;
  /** null when the tool has no preview; throws when the input does not match the schema */
  preview(name: string, input: unknown, context: ToolCallContext): Promise<AgentPreview | null>;
  /** `output` is what the original run returned: core tools such as memory_write restore from it */
  undo(name: string, input: unknown, context: ToolCallContext, output: unknown): Promise<unknown>;
  /** guides of the modules behind the tools, written by their authors for the system prompt */
  skills?(): readonly ModuleGuide[];
  /** how the groups of its tools are described, where the core does not know them itself */
  groups?(): readonly ToolGroup[];
  /** loads the tool a model named without having it; true: it is offered from the next step */
  reveal?(modelName: string): Promise<boolean>;
}

export type ToolCallStatus = "pending" | "ok" | "error" | "declined" | "expired" | "undone";

export interface ToolCallRecord {
  id: string;
  runId: string;
  callId: string;
  name: string;
  /** the line the owner reads about the call, worded when it was made */
  title: string;
  kind: AgentToolKind;
  input: unknown;
  output: unknown;
  status: ToolCallStatus;
  preview: AgentPreview | null;
  /** the view the call showed, null for every other call */
  view: ToolView | null;
  error: string | null;
  reversible: boolean;
  undoUntil: Date | null;
  /** ran at once only because of the confirmation level of the conversation */
  withoutCard: boolean;
  /** it opened something others shared, so what it returned may carry their words */
  broughtContent: boolean;
  /** the model call of the run that made it; 0 for a call no step of a loop made */
  step: number;
}

export interface NewToolCall {
  runId: string;
  callId: string;
  name: string;
  title: string;
  kind: AgentToolKind;
  input: unknown;
  status: ToolCallStatus;
  preview?: AgentPreview | null;
  view?: ToolView | null;
  output?: unknown;
  error?: string | null;
  reversible: boolean;
  undoUntil?: Date | null;
  withoutCard?: boolean | undefined;
  /** the call opened something other people shared, so it may carry their words (ADR-0079) */
  broughtContent?: boolean | undefined;
  step?: number | undefined;
}

export interface ToolCallStore {
  create(call: NewToolCall): Promise<ToolCallRecord>;
  update(
    id: string,
    patch: Partial<
      Pick<ToolCallRecord, "status" | "output" | "error" | "reversible" | "undoUntil" | "view">
    > & {
      decidedAt?: Date;
    },
  ): Promise<ToolCallRecord>;
  get(id: string): Promise<ToolCallRecord | null>;
}

export interface HistoryMessage {
  /** the stored message, what a summary is cut at */
  id?: string | undefined;
  role: "user" | "assistant";
  text: string;
}

export interface ConversationStore {
  /** newest messages last, those before `beforeMessageId`; the context builder trims by budget */
  history(
    conversationId: string,
    options: {
      limit: number;
      beforeMessageId: string;
      afterMessageId?: string | undefined;
      /** only this part of the conversation, null for its first one; absent: all of it */
      partId?: string | null | undefined;
    },
  ): Promise<HistoryMessage[]>;
  /** `runId` is null for a message that reports work finished after its run */
  addAssistantMessage(message: {
    conversationId: string;
    runId: string | null;
    text: string;
    /** the owner's message this answers; the answer joins its part of the conversation */
    triggerMessageId?: string | undefined;
  }): Promise<{ id: string }>;
}

/** The compressed account of the older messages of a conversation, kept for each of its parts on its own */
export interface SummaryStore {
  read(
    conversationId: string,
    partId: string | null,
  ): Promise<{ text: string; upTo: string } | null>;
  save(
    conversationId: string,
    partId: string | null,
    summary: { text: string; upTo: string },
  ): Promise<void>;
}

export interface RunStore {
  markRunning(runId: string): Promise<void>;
  /** how full the context of the run was */
  saveContext?(runId: string, report: ContextReport): Promise<void>;
  /** the cost may still grow after the run, when work it started finishes later */
  saveUsage?(runId: string, usage: UsageTotals): Promise<void>;
  finish(
    runId: string,
    result: {
      status: RunStatus;
      steps: number;
      usage: UsageTotals | null;
      error?: {
        code: string;
        params?: Record<string, string | number | boolean> | undefined;
        detail?: string | undefined;
      };
    },
  ): Promise<void>;
}

/** Where run events go: the Redis pub/sub of the run, buffered for resuming a dropped stream (ADR-0008) */
export interface EventSink {
  publish(runId: string, event: AgentEvent): Promise<void>;
}

/** Every write the agent performs is recorded (AGENTS.md rule 14); the full audit log joins later */
export interface AuditSink {
  record(entry: {
    action: string;
    toolName: string;
    toolCallId: string;
    runId: string;
    status: "ok" | "error" | "declined";
    input: unknown;
  }): Promise<void>;
}

/** The plan of the task in progress, one per conversation; it survives a restart because it is stored */
export interface PlanStore {
  current(conversationId: string): Promise<Plan | null>;
  /** null clears it; the run says which conversation the plan belongs to */
  saveForRun(runId: string, plan: Plan | null): Promise<void>;
}

export interface MemoryFileInfo {
  path: string;
  /** the first non-empty line, shown in the table of contents */
  summary: string;
  alwaysInContext: boolean;
  size: number;
}

/** Hub memory as Markdown files with versions (ADR-0018) */
export interface MemoryStore {
  list(): Promise<MemoryFileInfo[]>;
  read(path: string): Promise<{ path: string; content: string; alwaysInContext: boolean } | null>;
  search(query: string): Promise<Array<{ path: string; snippet: string }>>;
  /** creates a file or replaces its text, keeping the old text as a version; returns what an undo needs */
  write(
    path: string,
    content: string,
    options: { source: string; alwaysInContext?: boolean | undefined },
  ): Promise<{ created: boolean; previousVersionId: string | null; versionId: string }>;
  /** puts a file back as it was: a version's text, or removes it when the write created it */
  restore(path: string, versionId: string | null): Promise<void>;
  /** soft delete, the versions stay */
  remove(path: string, source: string): Promise<boolean>;
  /** always-in-context files for the prompt, newest first, already cut to the budget */
  forPrompt(
    budgetChars: number,
  ): Promise<{ always: Array<{ path: string; content: string }>; toc: MemoryFileInfo[] }>;
}

/** A pointer to an artifact: what the chat card and the model need to talk about it */
export interface ArtifactRef {
  id: string;
  title: string;
  kind: ArtifactKind;
  /** the latest version */
  version: number;
}

/** The artifact library as the agent sees it (ADR-0016); the store knows the owner and the run behind it */
export interface ArtifactSearchOptions {
  kind?: ArtifactKind | undefined;
  tag?: string | undefined;
  /** added to the library within these instants, the second excluded */
  addedFrom?: Date | undefined;
  addedBefore?: Date | undefined;
  limit: number;
  /** only matters in a chat of a project */
  wholeLibrary?: boolean | undefined;
}

export type ArtifactFound = ArtifactRef & {
  snippet: string | null;
  tags: string[];
  /** when it came into the library, ISO 8601 */
  addedAt: string;
};

export interface ArtifactStore {
  create(input: {
    kind: ArtifactKind;
    title: string;
    content: string;
    language?: string | undefined;
  }): Promise<ArtifactRef>;
  /** a new version; the earlier ones stay */
  update(
    id: string,
    input: { content: string; title?: string | undefined; note?: string | undefined },
  ): Promise<ArtifactRef>;
  read(
    id: string,
    version?: number,
  ): Promise<{ ref: ArtifactRef; text: string | null; mime: string; size: number } | null>;
  search(
    /** empty: only the other filters decide */
    query: string,
    options: ArtifactSearchOptions,
  ): Promise<ArtifactFound[]>;
  /** what `label` changes; null when the owner has no such artifact */
  labels(id: string): Promise<{ title: string; tags: string[] } | null>;
  /** renames and retags without making a version */
  label(
    id: string,
    patch: { title?: string | undefined; tags?: readonly string[] | undefined },
  ): Promise<void>;
  /** puts an earlier version back as a new one: what "Undo" of an update does */
  restoreVersion(id: string, version: number): Promise<ArtifactRef>;
  /** moves an artifact to the trash: what "Undo" of a create does */
  trash(id: string): Promise<void>;
}

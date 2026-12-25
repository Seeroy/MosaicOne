import type { UiNode } from "@mosaic/renderer";
import type {
  AgentEventView,
  PlanStepView,
  PreviewView,
  RetryView,
  RunErrorView,
} from "./events.ts";

type EventOf<T extends AgentEventView["type"]> = Extract<AgentEventView, { type: T }>;

type ArtifactLineRef = NonNullable<EventOf<"tool.finished">["artifact"]>;

export interface ToolLineView {
  callId: string;
  name: string;
  /** what the call does, in words */
  title: string;
  status: "running" | "ok" | "failed";
  undoable: boolean;
  toolCallId: string | null;
  undone: boolean;
  /** ran without a card because of the confirmation level */
  withoutCard: boolean;
  /** set for artifact_create and artifact_update: the line becomes a card */
  artifact: ArtifactLineRef | null;
  /** set when the tool returned a UI schema: the line becomes that view */
  view: UiNode | null;
}

/** What a run used; a price nobody knew is null, never zero */
export interface UsageView {
  promptTokens: number;
  completionTokens: number;
  costUsd: number | null;
  costRub: number | null;
}

export type CardKind = Exclude<EventOf<"tool.pending">["kind"], "read">;

export interface CardView {
  toolCallId: string;
  callId: string;
  name: string;
  title: string;
  kind: CardKind;
  preview: PreviewView | null;
  /** waiting writes with the same value came from one step and are offered as one card */
  group: string | null;
}

type FinalStatus = EventOf<"run.finished">["status"];

/** What the owner sees of the run that is going, or has just ended, below the last message */
export interface LiveRun {
  runId: string;
  phase: "starting" | "streaming" | "finished";
  text: string;
  thinking: boolean;
  /** set while a failed model request waits to be sent again */
  retry: RetryView | null;
  tools: ToolLineView[];
  cards: CardView[];
  plan: PlanStepView[] | null;
  usage: UsageView | null;
  finalStatus: FinalStatus | null;
  error: RunErrorView | null;
}

export type ChatAction =
  | { type: "start"; runId: string }
  /** a run found going when the chat was opened: followed unless a run is followed already */
  | { type: "attach"; runId: string }
  | { type: "event"; event: AgentEventView }
  | { type: "undone"; toolCallId: string }
  | { type: "plan.dismissed" }
  | { type: "clear" };

const initialLiveRun = (runId: string): LiveRun => ({
  runId,
  phase: "starting",
  text: "",
  thinking: false,
  retry: null,
  tools: [],
  cards: [],
  plan: null,
  usage: null,
  finalStatus: null,
  error: null,
});

function applyEvent(run: LiveRun, event: AgentEventView): LiveRun {
  switch (event.type) {
    case "run.started":
      return { ...run, phase: "streaming" };
    case "text":
      return { ...run, phase: "streaming", text: event.text, thinking: false };
    case "thinking":
      return { ...run, phase: "streaming", thinking: true };
    case "tool.started":
      return run.tools.some((tool) => tool.callId === event.callId)
        ? run
        : {
            ...run,
            tools: [
              ...run.tools,
              {
                callId: event.callId,
                name: event.name,
                title: event.title,
                status: "running",
                undoable: false,
                toolCallId: null,
                undone: false,
                withoutCard: false,
                artifact: null,
                view: null,
              },
            ],
          };
    case "tool.finished": {
      const finished: ToolLineView = {
        callId: event.callId,
        name: event.name,
        title: event.title,
        status: event.ok ? "ok" : "failed",
        undoable: event.undoable,
        toolCallId: event.toolCallId,
        undone: false,
        withoutCard: event.withoutCard ?? false,
        artifact: event.artifact ?? null,
        view: event.view ?? null,
      };
      // a stream joined late may miss "started", the finished event is enough
      return run.tools.some((tool) => tool.callId === event.callId)
        ? {
            ...run,
            tools: run.tools.map((tool) => (tool.callId === event.callId ? finished : tool)),
          }
        : { ...run, tools: [...run.tools, finished] };
    }
    case "tool.pending": {
      if (event.kind === "read") return run;
      const card: CardView = {
        toolCallId: event.toolCallId,
        callId: event.callId,
        name: event.name,
        title: event.title,
        kind: event.kind,
        preview: event.preview,
        // the same value the stored call carries
        group: event.kind === "write" && event.step > 0 ? `${run.runId}:${event.step}` : null,
      };
      return {
        ...run,
        // the card replaces the "running" line
        tools: run.tools.filter((tool) => tool.callId !== event.callId),
        cards: run.cards.some((existing) => existing.toolCallId === card.toolCallId)
          ? run.cards
          : [...run.cards, card],
      };
    }
    case "plan.updated":
      return { ...run, plan: event.steps };
    case "model.retry": {
      const { type: _type, ...retry } = event;
      return { ...run, phase: "streaming", thinking: false, retry };
    }
    case "model.resumed":
      return { ...run, retry: null };
    case "usage":
      return { ...run, usage: event.totals };
    case "run.finished":
      return {
        ...run,
        phase: "finished",
        thinking: false,
        retry: null,
        text: event.messageText !== "" ? event.messageText : run.text,
        finalStatus: event.status,
        error: event.error ?? null,
      };
    default:
      return event satisfies never;
  }
}

/** The state of the live run; null when nothing is going and the history alone is on screen */
export function chatReducer(state: LiveRun | null, action: ChatAction): LiveRun | null {
  switch (action.type) {
    case "start":
      // a message collected into the run that is followed starts nothing over
      return state?.runId === action.runId && state.phase !== "finished"
        ? state
        : initialLiveRun(action.runId);
    case "attach":
      return state && (state.runId === action.runId || state.phase !== "finished")
        ? state
        : initialLiveRun(action.runId);
    case "event":
      return state ? applyEvent(state, action.event) : state;
    case "undone":
      return state
        ? {
            ...state,
            tools: state.tools.map((tool) =>
              tool.toolCallId === action.toolCallId
                ? { ...tool, undone: true, undoable: false }
                : tool,
            ),
          }
        : state;
    case "plan.dismissed":
      return state ? { ...state, plan: null } : state;
    case "clear":
      return null;
    default:
      return action satisfies never;
  }
}

export const isRunning = (run: LiveRun | null): boolean => run !== null && run.phase !== "finished";

const MEMORY_TOOLS = new Set(["memory_create", "memory_write"]);

export const changesMemory = (name: string): boolean => MEMORY_TOOLS.has(name);

/** a card about memory has two texts to compare, a deletion included */
export const proposesMemory = (name: string): boolean =>
  MEMORY_TOOLS.has(name) || name === "memory_delete";

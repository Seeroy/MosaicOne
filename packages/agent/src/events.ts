import type { AgentToolKind, ArtifactRef } from "./ports.ts";
import type { PlanStep } from "./plan.ts";
import type { AgentPreview } from "./preview.ts";
import type { UsageTotals } from "@mosaic/ai";
import type { UiNode } from "@mosaic/renderer";

export type RunStatus =
  | "completed"
  | "failed"
  | "stopped"
  | "interrupted"
  | "awaiting_confirmation";

export interface RunError {
  code: string;
  params?: Record<string, string | number | boolean> | undefined;
  /** already redacted */
  detail?: string | undefined;
}

/** What a client sees of a run; sent over SSE in this order */
export type AgentEvent =
  | { type: "run.started" }
  /** the whole answer so far, not a delta: a client that joins late or resumes needs no history */
  | { type: "text"; text: string }
  | { type: "thinking" }
  /** `title` is the line the owner reads about the call, never the name or the input */
  | { type: "tool.started"; callId: string; name: string; title: string }
  | {
      type: "tool.finished";
      callId: string;
      /** the stored call, what "Undo" is sent for; absent when nothing was stored */
      toolCallId: string | null;
      name: string;
      title: string;
      ok: boolean;
      undoable: boolean;
      /** ran without the card "ask" would have shown: the chat keeps the line in sight */
      withoutCard?: boolean;
      /** the artifact a create or update made, so the chat can show its card */
      artifact?: ArtifactRef;
      /** the UI schema the call showed: the chat draws it instead of a muted line (ADR-0004) */
      view?: UiNode;
      /** the shape of a Telegram widget, when the view offers one */
      widget?: "list" | "stat" | "card" | "draft";
    }
  | {
      type: "tool.pending";
      toolCallId: string;
      callId: string;
      name: string;
      title: string;
      kind: AgentToolKind;
      preview: AgentPreview | null;
      /** the model call of the run that made the card: cards of one step are offered together */
      step: number;
    }
  /** waitMs is the whole wait, so a client with a wrong clock never counts from further than retryAt */
  | {
      type: "model.retry";
      attempt: number;
      maxAttempts: number;
      code: string;
      retryAt: string;
      waitMs: number;
    }
  /** the wait is over and the request is on its way again */
  | { type: "model.resumed" }
  /** the model before failed and a spare one goes on */
  | { type: "model.fallback"; from: string; to: string; code: string }
  /** the checklist of a multi-step task changed */
  | { type: "plan.updated"; steps: PlanStep[] }
  | { type: "usage"; totals: UsageTotals }
  | { type: "run.finished"; status: RunStatus; messageText: string; error?: RunError };

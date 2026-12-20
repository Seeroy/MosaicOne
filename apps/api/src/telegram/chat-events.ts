import {
  type AgentEvent,
  type AgentPreview,
  cardGroup,
  SHOW_VIEW,
  type ToolCallRecord,
} from "@mosaic/agent";
import type { ChatEvent, ChatPreview } from "@mosaic/telegram";

const toChatPreview = (preview: AgentPreview | null): ChatPreview | null => {
  if (preview === null) return null;
  switch (preview.kind) {
    case "summary":
    case "properties":
    case "question":
      return preview;
    case "plan":
      return {
        kind: "plan",
        steps: preview.steps.map((step) => ({ text: step.text, status: step.status })),
      };
    default:
      return preview satisfies never;
  }
};

/** The part of a run's stream a Telegram chat shows; everything else stays in the web app */
export function toChatEvent(event: AgentEvent, runId: string): ChatEvent | null {
  switch (event.type) {
    case "text":
      return { type: "text", text: event.text };
    case "tool.started":
      return { type: "tool.started", callId: event.callId, title: event.title };
    case "tool.finished":
      return {
        type: "tool.finished",
        callId: event.callId,
        toolCallId: event.toolCallId,
        title: event.title,
        ok: event.ok,
        undoable: event.undoable,
        ...(event.withoutCard && { withoutCard: true }),
        ...(event.artifact && { artifactId: event.artifact.id }),
        ...(event.view && {
          view: {
            node: event.view,
            widget: event.widget ?? null,
            pinnable: event.name === SHOW_VIEW,
          },
        }),
      };
    case "tool.pending":
      return {
        type: "tool.pending",
        toolCallId: event.toolCallId,
        title: event.title,
        kind: event.kind,
        preview: toChatPreview(event.preview),
        group: cardGroup({ runId, step: event.step, kind: event.kind }),
      };
    case "run.finished":
      return {
        type: "run.finished",
        status: event.status,
        messageText: event.messageText,
        ...(event.error && {
          error: {
            code: event.error.code,
            ...(event.error.params && { params: wordParams(event.error.params) }),
          },
        }),
      };
    case "model.retry":
      return {
        type: "model.retry",
        attempt: event.attempt,
        maxAttempts: event.maxAttempts,
        code: event.code,
        waitMs: event.waitMs,
      };
    case "model.resumed":
      return { type: "model.resumed" };
    case "run.started":
      return { type: "run.started" };
    case "thinking":
    case "plan.updated":
    case "model.fallback":
    case "usage":
      return null;
    default:
      return event satisfies never;
  }
}

const wordParams = (
  params: Record<string, string | number | boolean>,
): Record<string, string | number> =>
  Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      typeof value === "boolean" ? String(value) : value,
    ]),
  );

export const pendingEvent = (
  record: ToolCallRecord,
): Extract<ChatEvent, { type: "tool.pending" }> => ({
  type: "tool.pending",
  toolCallId: record.id,
  title: record.title,
  kind: record.kind,
  preview: toChatPreview(record.preview),
  group: cardGroup(record),
});

import { UiNodeSchema } from "@mosaic/renderer";
import { z } from "zod";

// SSE is not in OpenAPI, so run events of packages/agent are validated here, unknown ones skipped

const PlanStepSchema = z.object({
  text: z.string(),
  action: z.enum(["read", "write", "delete"]),
  status: z.enum(["pending", "in_progress", "done", "skipped"]),
});

export type PlanStepView = z.output<typeof PlanStepSchema>;

export const PreviewSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("summary"), text: z.string() }),
  z.object({
    kind: z.literal("properties"),
    rows: z.array(z.object({ label: z.string(), value: z.string() })),
  }),
  z.object({ kind: z.literal("plan"), steps: z.array(PlanStepSchema) }),
  // module draft card as a UI schema
  z.object({ kind: z.literal("view"), node: UiNodeSchema }),
  z.object({
    kind: z.literal("question"),
    question: z.string(),
    options: z.array(z.string()),
    multiple: z.boolean(),
    allowCustom: z.boolean(),
  }),
]);

export type PreviewView = z.output<typeof PreviewSchema>;

const ArtifactRefSchema = z.object({
  id: z.string(),
  title: z.string(),
  kind: z.enum(["document", "html", "code", "table", "diagram", "image", "audio", "pdf", "file"]),
  version: z.number(),
});

const UsageSchema = z.object({
  promptTokens: z.number(),
  completionTokens: z.number(),
  costUsd: z.number().nullable(),
  costRub: z.number().nullable().catch(null),
});

const ErrorSchema = z.object({
  code: z.string(),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  detail: z.string().optional(),
});

export type RunErrorView = z.output<typeof ErrorSchema>;

export const AgentEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("run.started") }),
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("thinking") }),
  z.object({
    type: z.literal("tool.started"),
    callId: z.string(),
    name: z.string(),
    title: z.string(),
  }),
  z.object({
    type: z.literal("tool.finished"),
    callId: z.string(),
    toolCallId: z.string().nullable(),
    name: z.string(),
    title: z.string(),
    ok: z.boolean(),
    undoable: z.boolean(),
    /** ran without a card because of the confirmation level */
    withoutCard: z.boolean().optional(),
    /** artifact made by a create or update call */
    artifact: ArtifactRefSchema.optional(),
    /** UI schema returned by the tool, drawn instead of the plain line */
    view: UiNodeSchema.optional(),
  }),
  z.object({
    type: z.literal("tool.pending"),
    toolCallId: z.string(),
    callId: z.string(),
    name: z.string(),
    title: z.string(),
    kind: z.enum(["write", "destructive", "plan", "ask", "read"]),
    preview: PreviewSchema.nullable(),
    /** the model call of the run that made the card */
    step: z.number(),
  }),
  z.object({ type: z.literal("plan.updated"), steps: z.array(PlanStepSchema) }),
  z.object({
    type: z.literal("model.retry"),
    attempt: z.number(),
    maxAttempts: z.number(),
    code: z.string(),
    retryAt: z.string(),
    waitMs: z.number(),
  }),
  z.object({ type: z.literal("model.resumed") }),
  z.object({ type: z.literal("usage"), totals: UsageSchema }),
  z.object({
    type: z.literal("run.finished"),
    status: z.enum(["completed", "failed", "stopped", "interrupted", "awaiting_confirmation"]),
    messageText: z.string(),
    error: ErrorSchema.optional(),
  }),
]);

export type AgentEventView = z.output<typeof AgentEventSchema>;

/** A temporarily failed model request waiting to be retried */
export type RetryView = Omit<Extract<AgentEventView, { type: "model.retry" }>, "type">;

export const EVENT_TYPES = [
  "run.started",
  "text",
  "thinking",
  "tool.started",
  "tool.finished",
  "tool.pending",
  "plan.updated",
  "model.retry",
  "model.resumed",
  "usage",
  "run.finished",
] as const;

import { ArtifactKindSchema } from "@mosaic/artifacts";
import { ATTACHMENT_CLASSES, MAX_ATTACHMENTS_PER_MESSAGE } from "@mosaic/media";
import { THINKING_LEVELS } from "@mosaic/sdk";
import { z } from "zod";

/** null: as the model or the provider has it; `on` is the model's own default */
export const ThinkingLevelSchema = z.enum(THINKING_LEVELS).meta({ id: "ThinkingLevel" });

/** a bit under the 36 MB JSON limit, so a big file gets ATTACHMENT_TOO_LARGE and not a validation error */
const MAX_BASE64_CHARS = 35_000_000;

export const PlanStepViewSchema = z.object({
  text: z.string(),
  action: z.enum(["read", "write", "delete"]),
  status: z.enum(["pending", "in_progress", "done", "skipped"]),
});

export const ToolPreviewSchema = z
  .discriminatedUnion("kind", [
    z.object({ kind: z.literal("summary"), text: z.string() }),
    z.object({
      kind: z.literal("properties"),
      rows: z.array(z.object({ label: z.string(), value: z.string() })),
    }),
    z.object({ kind: z.literal("plan"), steps: z.array(PlanStepViewSchema) }),
    z.object({
      kind: z.literal("question"),
      question: z.string(),
      options: z.array(z.string()),
      multiple: z.boolean(),
      allowCustom: z.boolean(),
    }),
  ])
  .meta({ id: "ToolPreview" });

export const ToolCallViewSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    /** the action in words, shown instead of the name */
    title: z.string(),
    /** `plan` and `ask` are the agent's own cards: a plan to approve and a question to answer */
    kind: z.enum(["read", "write", "destructive", "plan", "ask"]),
    status: z.enum(["pending", "ok", "error", "declined", "expired", "undone"]),
    preview: ToolPreviewSchema.nullable(),
    reversible: z.boolean(),
    /** the end of the "Undo" window of a reversible write */
    undoUntil: z.date().nullable(),
    /** waiting writes with the same value came from one step and are offered as one card */
    group: z.string().nullable(),
  })
  .meta({ id: "ToolCall" });

const UsageViewSchema = z
  .object({
    promptTokens: z.number(),
    completionTokens: z.number(),
    /** null when no source knew the price: shown as unknown, never as zero */
    costUsd: z.number().nullable(),
    costRub: z.number().nullable(),
  })
  .meta({ id: "RunUsage" });

const AttachmentViewSchema = z
  .object({
    /** the artifact that holds the file */
    id: z.uuid(),
    name: z.string(),
    mime: z.string(),
    size: z.number().int().nonnegative(),
    class: z.enum(ATTACHMENT_CLASSES),
  })
  .meta({ id: "Attachment" });

const MessageViewSchema = z
  .object({
    id: z.uuid(),
    role: z.enum(["user", "assistant"]),
    channel: z.string(),
    text: z.string(),
    runId: z.uuid().nullable(),
    /** the part of the main conversation; null for its first one and for every chat */
    partId: z.uuid().nullable(),
    /** files attached to the message; each is an artifact */
    attachments: z.array(AttachmentViewSchema),
    /** an answer made again shares this id with the first answer of its group; null for a single answer */
    variantOf: z.uuid().nullable(),
    /** set when the chosen model failed and a spare one wrote this answer */
    fallback: z.object({ from: z.string(), to: z.string(), code: z.string() }).nullable(),
    /** what the run that wrote this answer used; null for the owner's messages */
    usage: UsageViewSchema.nullable(),
    /** the job run that wrote this message, for the "not this" and "more like this" buttons under it */
    job: z.object({ jobId: z.uuid(), jobRunId: z.uuid() }).nullable(),
    /** a message of the owner that waits for the answer going before it */
    queued: z.boolean(),
    createdAt: z.date(),
  })
  .meta({ id: "Message" });

const ArtifactRefViewSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    kind: ArtifactKindSchema,
    /** the latest version */
    version: z.number().int().positive(),
  })
  .meta({ id: "ArtifactRef" });

/** A tool the agent used in a past run, for the muted lines of the history */
const ToolActivitySchema = z
  .object({
    id: z.uuid(),
    runId: z.uuid(),
    name: z.string(),
    kind: z.enum(["read", "write", "destructive", "plan", "ask"]),
    status: z.enum(["pending", "ok", "error", "declined", "expired", "undone"]),
    /** the action in words, shown instead of the name */
    title: z.string(),
    /** confirmed or started, and its result is still to come, such as a picture being drawn */
    working: z.boolean(),
    /** true while the "Undo" window of a reversible write is open */
    undoable: z.boolean(),
    /** ran without a confirmation card because of the confirmation level */
    withoutCard: z.boolean(),
    /** the artifact this call made or changed, for its card in the chat */
    artifact: ArtifactRefViewSchema.nullable(),
    /** the UI schema the call showed (docs/module-sdk.md 4) */
    view: z.record(z.string(), z.unknown()).nullable(),
    /** the card the owner was asked with and what was decided; null: no card */
    card: z
      .object({
        /** the preview the card showed, as in `tool.pending` */
        preview: z.record(z.string(), z.unknown()).nullable(),
        /** the owner's answer to a question */
        answer: z.string().nullable(),
        decidedAt: z.date().nullable(),
      })
      .nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "ToolActivity" });

const TalkSchema = z
  .object({
    /** the part the next message goes to */
    currentPartId: z.uuid().nullable(),
    /** the current part and those of the listed messages; null is the first part */
    parts: z.array(z.object({ id: z.uuid().nullable(), startedAt: z.date() })),
  })
  .meta({ id: "ConversationTalk" });

export const MessageListSchema = z
  .object({
    /** how the main conversation is split into parts; null for a chat */
    talk: TalkSchema.nullable(),
    messages: z.array(MessageViewSchema),
    toolCalls: z.array(ToolActivitySchema),
    /** true when newer messages exist: only a list asked around an old message ends early */
    hasNewer: z.boolean(),
    /** the run that is going now, so a page opened during it can follow its stream again */
    activeRunId: z.uuid().nullable(),
    /** the newest run when a stopped or lost worker cut it short, so the page can say so and offer to retry */
    interruptedRunId: z.uuid().nullable(),
  })
  .meta({ id: "MessageList" });

export const SendBodySchema = z
  .object({
    /** may be empty when files are attached */
    text: z.string().trim().max(20_000),
    channel: z.enum(["web", "miniapp"]).default("web"),
    /** artifacts from `POST /attachments`, at most six */
    attachmentIds: z.array(z.uuid()).max(MAX_ATTACHMENTS_PER_MESSAGE).default([]),
    /** the path of the screen the owner writes beside; the agent is told which it is */
    screen: z
      .string()
      .max(200)
      .regex(/^\/[\w./-]*$/)
      .optional(),
    /** the owner agreed to this request although a spending limit is used up */
    overLimit: z.boolean().optional(),
  })
  .refine((body) => body.text !== "" || body.attachmentIds.length > 0, {
    message: "give a text or attach a file",
    path: ["text"],
  })
  .meta({ id: "SendMessageBody" });

export const UploadAttachmentBodySchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    /** what the browser says it is; the bytes decide */
    mime: z.string().trim().max(120).default(""),
    contentBase64: z.string().min(1).max(MAX_BASE64_CHARS),
    conversationId: z.uuid().optional(),
  })
  .meta({ id: "UploadAttachmentBody" });

export const AttachmentSchema = AttachmentViewSchema;

export const TranscribeBodySchema = z
  .object({
    contentBase64: z.string().min(1).max(MAX_BASE64_CHARS),
    mime: z.string().trim().max(120).default("audio/webm"),
    fileName: z.string().trim().max(255).default("voice.webm"),
  })
  .meta({ id: "TranscribeBody" });

export const TranscriptSchema = z.object({ text: z.string() }).meta({ id: "Transcript" });

export const SentSchema = z
  .object({
    messageId: z.uuid(),
    runId: z.uuid(),
    /** an earlier run of the conversation is going, this one answers after it */
    queued: z.boolean(),
  })
  .meta({ id: "SentMessage" });

export const RunViewSchema = z
  .object({
    id: z.uuid(),
    status: z.enum([
      "queued",
      "running",
      "awaiting_confirmation",
      "completed",
      "failed",
      "stopped",
      "interrupted",
    ]),
    steps: z.number().int(),
    /** a code of the error catalog; the client translates it */
    errorCode: z.string().nullable(),
    errorParams: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).nullable(),
    /** already redacted, shown under "Details" */
    errorDetail: z.string().nullable(),
    toolCalls: z.array(ToolCallViewSchema),
  })
  .meta({ id: "AgentRun" });

export const DecisionBodySchema = z
  .object({ approve: z.boolean() })
  .meta({ id: "ToolCallDecisionBody" });

export const DecisionResultSchema = ToolCallViewSchema.extend({
  /** the run that carries on after a plan decision or an answer; follow its stream */
  continuationRunId: z.uuid().nullable(),
}).meta({ id: "ToolCallDecision" });

export const ViewActionBodySchema = z
  .object({
    /** an action exactly as a button of the view holds it */
    action: z.union([
      z.object({ tool: z.string().min(1).max(120), input: z.unknown().optional() }),
      z.object({ open: z.string().min(1).max(120), params: z.unknown().optional() }),
    ]),
  })
  .meta({ id: "ViewActionBody" });

export const ViewActionResultSchema = z
  .object({
    /** done: it ran; pending: a confirmation card waits in the chat; failed: the tool refused */
    outcome: z.enum(["done", "pending", "failed"]),
    toolCall: ToolCallViewSchema,
  })
  .meta({ id: "ViewActionResult" });

export const AnswerBodySchema = z
  .object({
    choices: z.array(z.string()).max(5).optional(),
    text: z.string().trim().max(500).optional(),
  })
  .meta({ id: "AnswerQuestionBody" });

export const PendingListSchema = z
  .object({ toolCalls: z.array(ToolCallViewSchema) })
  .meta({ id: "PendingToolCalls" });

export const PlanViewSchema = z
  .object({ steps: z.array(PlanStepViewSchema).nullable() })
  .meta({ id: "ConversationPlan" });

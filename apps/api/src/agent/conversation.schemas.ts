import { CONFIRMATION_LEVELS, MAX_NEW_PART_AFTER_HOURS } from "@mosaic/agent";
import { z } from "zod";
import { ThinkingLevelSchema } from "./agent.schemas.ts";

export const ModeSchema = z.enum(["hub", "memory", "clean"]);

export const ModelChoiceSchema = z
  .object({ providerId: z.uuid(), model: z.string().trim().min(1).max(200) })
  .meta({ id: "ModelChoice" });

export const ConfirmationLevelSchema = z
  .enum(CONFIRMATION_LEVELS)
  .meta({ id: "ConfirmationLevel" });

export const ConfirmationBodySchema = z
  .object({ level: ConfirmationLevelSchema })
  .meta({ id: "ConfirmationBody" });

export const ConfirmationSettingsSchema = z
  .object({
    /** at the "ask" level every write waits for a card, a reversible one too; never loosens the policy */
    askBeforeWrite: z.boolean(),
    /** `always`: every new plan waits for "Yes"; `soft`: only one that deletes or writes more than five times */
    planApproval: z.enum(["soft", "always"]),
  })
  .meta({ id: "ConfirmationSettings" });

export const ConfirmationSettingsBodySchema = ConfirmationSettingsSchema.partial().meta({
  id: "ConfirmationSettingsBody",
});

export const ConversationViewSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(["main", "chat"]),
    /** hub: all tools and memory; memory: memory only; clean: nothing of the hub */
    mode: ModeSchema,
    title: z.string().nullable(),
    /** the chat's own model; null follows the `chat` role */
    model: ModelChoiceSchema.nullable(),
    /** reasoning of this chat; null: as the model or the role has it */
    thinking: ThinkingLevelSchema.nullable(),
    /** web search of a clean chat; the other modes always have it */
    webSearch: z.boolean(),
    /** how much the agent asks before writing; changed by its own route */
    confirmation: ConfirmationLevelSchema,
    /** kept at the top of the list; the main conversation is there anyway and never has it */
    pinned: z.boolean(),
    archived: z.boolean(),
    updatedAt: z.date(),
    /** the project the chat belongs to; its mode, instruction and, unless the chat has its own, model apply */
    project: z
      .object({ id: z.uuid(), title: z.string(), model: ModelChoiceSchema.nullable() })
      .meta({ id: "ConversationProject" })
      .nullable(),
  })
  .meta({ id: "Conversation" });

export const ConversationListItemSchema = ConversationViewSchema.extend({
  /** the start of the last message without markup; null while the chat is empty */
  preview: z.string().nullable(),
  /** the last run of the agent ended in an error */
  failed: z.boolean(),
  /** the last message is an answer the owner has not seen */
  unread: z.boolean(),
}).meta({ id: "ConversationListItem" });

export const ConversationListSchema = z
  .object({ conversations: z.array(ConversationListItemSchema) })
  .meta({ id: "ConversationList" });

export const CreateConversationBodySchema = z
  .object({
    mode: ModeSchema.default("hub"),
    title: z.string().trim().min(1).max(80).optional(),
    /** a chat inside this project; it takes the mode of the project */
    projectId: z.uuid().optional(),
  })
  .meta({ id: "CreateConversationBody" });

export const UpdateConversationBodySchema = z
  .object({
    title: z.string().trim().min(1).max(80).nullable().optional(),
    mode: ModeSchema.optional(),
    /** null goes back to the model of the `chat` role */
    model: ModelChoiceSchema.nullable().optional(),
    thinking: ThinkingLevelSchema.nullable().optional(),
    webSearch: z.boolean().optional(),
    archived: z.boolean().optional(),
    /** keeps a chat at the top of the list; only a chat can be pinned */
    pinned: z.boolean().optional(),
    /** moves a chat into a project, which gives it the mode of the project; null takes it out */
    projectId: z.uuid().nullable().optional(),
  })
  .meta({ id: "UpdateConversationBody" });

export const RegenerateBodySchema = z
  .object({
    /** answer with another model, this once */
    model: ModelChoiceSchema.optional(),
    /** the owner agreed to this request although a spending limit is used up */
    overLimit: z.boolean().optional(),
  })
  .meta({ id: "RegenerateBody" })
  // sent without a body: the same model again
  .prefault({});

export const ChatSearchSchema = z
  .object({
    results: z.array(
      z.object({
        conversation: ConversationViewSchema,
        /** the newest message that matched; null when only the title did */
        messageId: z.uuid().nullable(),
        snippet: z.string().nullable(),
      }),
    ),
  })
  .meta({ id: "ChatSearch" });

export const ChatExportSchema = z
  .object({ fileName: z.string(), markdown: z.string() })
  .meta({ id: "ChatExport" });

export const ChatContextSchema = z
  .object({
    /** false: no answer yet, so only the history is counted */
    measured: z.boolean(),
    model: z.string().nullable(),
    limitTokens: z.number().int(),
    /** false: the window of the model is unknown and a default is assumed */
    limitKnown: z.boolean(),
    /** estimate of what the next message sends before the owner's own words */
    usedTokens: z.number().int(),
    blocks: z.object({
      core: z.number().int(),
      memory: z.number().int(),
      project: z.number().int(),
      modules: z.number().int(),
      tools: z.number().int(),
      summary: z.number().int(),
      history: z.number().int(),
      message: z.number().int(),
    }),
    /** the old part of the history is sent as a summary */
    summarized: z.boolean(),
    /** input of the next message; null when the price or the rate is unknown */
    nextCostUsd: z.number().nullable(),
    nextCostRub: z.number().nullable(),
    inputPerMUsd: z.number().nullable(),
    rubPerUsd: z.number().nullable(),
  })
  .meta({ id: "ChatContext" });

export const StartedPartSchema = z
  .object({
    partId: z.uuid().nullable(),
    /** false: the current part has nothing in it yet, so it is already new */
    started: z.boolean(),
  })
  .meta({ id: "StartedPart" });

export const ContinuePartBodySchema = z
  .object({ messageId: z.uuid() })
  .meta({ id: "ContinuePartBody" });

export const ContinuedPartSchema = z
  .object({ partId: z.uuid().nullable(), moved: z.boolean() })
  .meta({ id: "ContinuedPart" });

export const PartSettingsSchema = z
  .object({
    /** hours of silence after which a message starts a new part; null: never */
    newPartAfterHours: z.number().int().min(1).max(MAX_NEW_PART_AFTER_HOURS).nullable(),
  })
  .meta({ id: "ConversationPartSettings" });

export const MainConversationSchema = z.object({ id: z.uuid() }).meta({ id: "MainConversation" });

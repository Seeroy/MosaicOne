import { MAX_PROJECT_INSTRUCTION_CHARS, PROJECT_TAG_CHARS } from "@mosaic/agent";
import { z } from "zod";
import {
  ConversationListItemSchema,
  ModelChoiceSchema,
  ModeSchema,
} from "../agent/conversation.schemas.ts";
import { ArtifactViewSchema } from "../artifacts/artifacts.schemas.ts";

const MAX_FILES_AT_ONCE = 50;

const TitleSchema = z.string().trim().min(1).max(80);
const InstructionSchema = z.string().trim().max(MAX_PROJECT_INSTRUCTION_CHARS);

export const ProjectViewSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    /** what the assistant is told in every chat of the project */
    instruction: z.string(),
    /** the mode of every chat of the project */
    mode: ModeSchema,
    /** the model of its chats unless a chat chose its own; null follows the `chat` role */
    model: ModelChoiceSchema.nullable(),
    pinned: z.boolean(),
    /** the project's file in the memory folder; it may not exist yet */
    memoryPath: z.string(),
    /** records of modules with this tag are in the knowledge base; empty: none are */
    tag: z.string(),
    /** whether the project has a topic in the private chat with the Telegram bot */
    telegramTopic: z.boolean(),
    chatCount: z.number().int().nonnegative(),
    fileCount: z.number().int().nonnegative(),
    updatedAt: z.date(),
  })
  .meta({ id: "Project" });

export const ProjectListSchema = z
  .object({ projects: z.array(ProjectViewSchema) })
  .meta({ id: "ProjectList" });

const ProjectRecordSchema = z
  .object({
    /** the slug of the module that keeps the record */
    module: z.string(),
    id: z.string(),
    title: z.string(),
    /** the screen that opens it */
    path: z.string().optional(),
  })
  .meta({ id: "ProjectRecord" });

export const ProjectDetailSchema = z
  .object({
    project: ProjectViewSchema,
    /** the knowledge base: artifacts of the library attached to the project */
    files: z.array(ArtifactViewSchema),
    /** the chats of the project that are not in the archive, newest activity first */
    chats: z.array(ConversationListItemSchema),
    /** the text of the memory file; null while nobody has written it */
    memory: z.string().nullable(),
    /** the newest records of modules filed under the tag of the project */
    records: z.array(ProjectRecordSchema),
    recordCount: z.number().int().nonnegative(),
  })
  .meta({ id: "ProjectDetail" });

export const CreateProjectBodySchema = z
  .object({
    title: TitleSchema,
    instruction: InstructionSchema.default(""),
    mode: ModeSchema.default("hub"),
  })
  .meta({ id: "CreateProjectBody" });

export const UpdateProjectBodySchema = z
  .object({
    title: TitleSchema.optional(),
    instruction: InstructionSchema.optional(),
    /** records of modules with this tag join the knowledge base; empty takes them out */
    tag: z.string().trim().max(PROJECT_TAG_CHARS).optional(),
    /** the chats of the project change their mode with it */
    mode: ModeSchema.optional(),
    /** null goes back to the model of the `chat` role */
    model: ModelChoiceSchema.nullable().optional(),
    pinned: z.boolean().optional(),
  })
  .meta({ id: "UpdateProjectBody" });

export const ProjectFilesBodySchema = z
  .object({ artifactIds: z.array(z.uuid()).min(1).max(MAX_FILES_AT_ONCE) })
  .meta({ id: "ProjectFilesBody" });

import { Audit, Endpoint } from "@mosaic/core";
import { AgentErrors } from "@mosaic/agent";
import { attachmentsOf } from "@mosaic/media";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { ownerChannel } from "../auth/owner-channel.ts";
import {
  ChatContextSchema,
  ChatExportSchema,
  ChatSearchSchema,
  RegenerateBodySchema,
  ConfirmationBodySchema,
  ConfirmationSettingsBodySchema,
  ConfirmationSettingsSchema,
  ConversationListSchema,
  ContinuedPartSchema,
  ContinuePartBodySchema,
  ConversationViewSchema,
  CreateConversationBodySchema,
  PartSettingsSchema,
  StartedPartSchema,
  MainConversationSchema,
  UpdateConversationBodySchema,
} from "./conversation.schemas.ts";
import {
  PendingListSchema,
  PlanViewSchema,
  MessageListSchema,
  SendBodySchema,
  SentSchema,
} from "./agent.schemas.ts";
import { ChatInsightsService } from "./chat-insights.service.ts";
import { ConfirmationService } from "./confirmation.service.ts";
import { ConversationPartsService } from "./conversation-parts.service.ts";
import { ConversationsService } from "./conversations.service.ts";
import { ToolCallsService } from "./tool-calls.service.ts";
import { SessionOnly, TokenSection } from "../auth/token-scope.ts";
import { toolCallView } from "./tool-call-view.ts";
import { idParam } from "../http/params.ts";

@TokenSection("chats")
@Controller()
export class ConversationsController {
  constructor(
    private readonly conversations: ConversationsService,
    private readonly toolCalls: ToolCallsService,
    private readonly insights: ChatInsightsService,
    private readonly confirmation: ConfirmationService,
    private readonly parts: ConversationPartsService,
  ) {}

  @Get("conversations/search")
  @Endpoint({
    operationId: "searchConversations",
    summary: "Chats whose title or messages hold the words",
    response: ChatSearchSchema,
  })
  async search(
    @Query("q", { schema: z.string().trim().min(2).max(200) }) query: string,
  ): Promise<z.output<typeof ChatSearchSchema>> {
    return { results: await this.insights.search(query) };
  }

  @Get("conversations/:id/export")
  @Endpoint({
    operationId: "exportConversation",
    summary: "A chat as a Markdown file",
    response: ChatExportSchema,
  })
  export(
    @Param("id", { schema: idParam }) conversationId: string,
  ): Promise<z.output<typeof ChatExportSchema>> {
    return this.insights.export(conversationId);
  }

  @Get("conversations/:id/context")
  @Endpoint({
    operationId: "getConversationContext",
    summary: "How full the context is and what the next message would cost",
    response: ChatContextSchema,
  })
  context(
    @Param("id", { schema: idParam }) conversationId: string,
  ): Promise<z.output<typeof ChatContextSchema>> {
    return this.insights.context(conversationId);
  }

  @Get("conversations/:id/pending")
  @Endpoint({
    operationId: "listPendingToolCalls",
    summary: "Cards still waiting for the owner in a conversation",
    response: PendingListSchema,
  })
  async pending(
    @Param("id", { schema: idParam }) conversationId: string,
  ): Promise<z.output<typeof PendingListSchema>> {
    await this.conversations.messages(conversationId, 1);
    return { toolCalls: (await this.toolCalls.pending(conversationId)).map(toolCallView) };
  }

  @Get("conversations/:id/plan")
  @Endpoint({
    operationId: "getConversationPlan",
    summary: "The plan of the task in progress, if any",
    response: PlanViewSchema,
  })
  async plan(
    @Param("id", { schema: idParam }) conversationId: string,
  ): Promise<z.output<typeof PlanViewSchema>> {
    await this.conversations.messages(conversationId, 1);
    return { steps: (await this.toolCalls.plan(conversationId))?.steps ?? null };
  }

  @Audit({ action: "conversation.plan.dismiss", category: "data", resourceType: "conversation" })
  @Delete("conversations/:id/plan")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "dismissConversationPlan",
    summary: "Put away the plan of a conversation",
    status: HttpStatus.NO_CONTENT,
  })
  async dismissPlan(@Param("id", { schema: idParam }) conversationId: string): Promise<void> {
    await this.conversations.messages(conversationId, 1);
    await this.toolCalls.dismissPlan(conversationId);
  }

  @Get("conversations")
  @Endpoint({
    operationId: "listConversations",
    summary: "Chats of the owner, newest activity first",
    response: ConversationListSchema,
  })
  async list(
    @Query("archived", { schema: z.enum(["true", "false"]).default("false") }) archived:
      | "true"
      | "false",
  ): Promise<z.output<typeof ConversationListSchema>> {
    return { conversations: await this.conversations.list(archived === "true") };
  }

  @Post("conversations")
  @HttpCode(HttpStatus.CREATED)
  @Endpoint({
    operationId: "createConversation",
    summary: "Start a new chat",
    status: HttpStatus.CREATED,
    response: ConversationViewSchema,
  })
  create(
    @Body({ schema: CreateConversationBodySchema }) body: z.output<
      typeof CreateConversationBodySchema
    >,
  ): Promise<z.output<typeof ConversationViewSchema>> {
    return this.conversations.create(body);
  }

  @Patch("conversations/:id")
  @Endpoint({
    operationId: "updateConversation",
    summary: "Rename, pin, change the mode of, move between projects, archive or restore a chat",
    response: ConversationViewSchema,
  })
  update(
    @Param("id", { schema: idParam }) conversationId: string,
    @Body({ schema: UpdateConversationBodySchema }) body: z.output<
      typeof UpdateConversationBodySchema
    >,
  ): Promise<z.output<typeof ConversationViewSchema>> {
    return this.conversations.update(conversationId, body);
  }

  // never reachable with an API token: a client of the hub must not widen what the agent may do (ADR-0047)
  @Audit({ skip: true })
  @SessionOnly()
  @Put("conversations/:id/confirmation")
  @Endpoint({
    operationId: "setConversationConfirmation",
    summary: "Choose how much the agent asks before it writes in a conversation",
    response: ConversationViewSchema,
  })
  setConfirmation(
    @Param("id", { schema: idParam }) conversationId: string,
    @Body({ schema: ConfirmationBodySchema }) body: z.output<typeof ConfirmationBodySchema>,
  ): Promise<z.output<typeof ConversationViewSchema>> {
    return this.confirmation.setConfirmation(conversationId, body.level);
  }

  @Get("confirmation-settings")
  @Endpoint({
    operationId: "getConfirmationSettings",
    summary: "When the agent asks: before any write, before every plan",
    response: ConfirmationSettingsSchema,
  })
  confirmationSettings(): Promise<z.output<typeof ConfirmationSettingsSchema>> {
    return this.confirmation.confirmationSettings();
  }

  // switching it off lets more through, so an API token cannot (ADR-0047)
  @Audit({
    action: "conversation.confirmation-settings",
    category: "settings",
    resourceType: "user",
  })
  @SessionOnly()
  @Put("confirmation-settings")
  @Endpoint({
    operationId: "setConfirmationSettings",
    summary: "Change when the agent asks: before any write, before every plan",
    description: "A field that is left out keeps its value.",
    response: ConfirmationSettingsSchema,
  })
  setConfirmationSettings(
    @Body({ schema: ConfirmationSettingsBodySchema }) body: z.output<
      typeof ConfirmationSettingsBodySchema
    >,
  ): Promise<z.output<typeof ConfirmationSettingsSchema>> {
    return this.confirmation.setConfirmationSettings(body);
  }

  @Get("conversations/main")
  @Endpoint({
    operationId: "getMainConversation",
    summary: "The main conversation of the owner",
    response: MainConversationSchema,
  })
  main(): Promise<z.output<typeof MainConversationSchema>> {
    return this.conversations.main();
  }

  @Get("conversations/main/settings")
  @Endpoint({
    operationId: "getConversationPartSettings",
    summary: "When the main conversation starts a new part by itself",
    response: PartSettingsSchema,
  })
  partSettings(): Promise<z.output<typeof PartSettingsSchema>> {
    return this.parts.partSettings();
  }

  @Audit({ action: "conversation.part-settings", category: "settings", resourceType: "user" })
  @Put("conversations/main/settings")
  @Endpoint({
    operationId: "setConversationPartSettings",
    summary: "Change or switch off the silence that starts a new part",
    response: PartSettingsSchema,
  })
  setPartSettings(
    @Body({ schema: PartSettingsSchema }) body: z.output<typeof PartSettingsSchema>,
  ): Promise<z.output<typeof PartSettingsSchema>> {
    return this.parts.setPartSettings(body.newPartAfterHours);
  }

  @Audit({ action: "conversation.new-part", category: "chats", resourceType: "conversation" })
  @Post("conversations/:id/parts")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "startConversationPart",
    summary: "Start a new part of the main conversation: the next answer gets no earlier history",
    response: StartedPartSchema,
    errors: [AgentErrors.CONVERSATION_BUSY],
  })
  newPart(
    @Param("id", { schema: idParam }) conversationId: string,
  ): Promise<z.output<typeof StartedPartSchema>> {
    return this.parts.newPart(conversationId);
  }

  @Audit({ action: "conversation.continue-part", category: "chats", resourceType: "conversation" })
  @Post("conversations/:id/parts/continue")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "continueConversationPart",
    summary: "Go on with the part of the main conversation a message belongs to",
    response: ContinuedPartSchema,
    errors: [AgentErrors.CONVERSATION_BUSY],
  })
  continuePart(
    @Param("id", { schema: idParam }) conversationId: string,
    @Body({ schema: ContinuePartBodySchema }) body: z.output<typeof ContinuePartBodySchema>,
  ): Promise<z.output<typeof ContinuedPartSchema>> {
    return this.parts.continueFrom(conversationId, body.messageId);
  }

  @Audit({ action: "conversation.rejoin-part", category: "chats", resourceType: "conversation" })
  @Post("conversations/:id/parts/:partId/rejoin")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "rejoinConversationPart",
    summary: "Join the current part with the one before it",
    status: HttpStatus.NO_CONTENT,
    errors: [AgentErrors.CONVERSATION_PART_MOVED],
  })
  rejoinPart(
    @Param("id", { schema: idParam }) conversationId: string,
    @Param("partId", { schema: idParam }) partId: string,
  ): Promise<void> {
    return this.parts.rejoinPrevious(conversationId, partId);
  }

  @Get("conversations/:id/messages")
  @Endpoint({
    operationId: "listMessages",
    summary: "The newest messages of a conversation or those around one of them, oldest first",
    response: MessageListSchema,
  })
  async messages(
    @Param("id", { schema: idParam }) conversationId: string,
    @Query("limit", { schema: z.coerce.number().int().min(1).max(200).default(50) }) limit: number,
    @Query("around", { schema: idParam.optional() }) around?: string,
  ): Promise<z.output<typeof MessageListSchema>> {
    const history = await this.conversations.history(conversationId, limit, around);
    return {
      hasNewer: history.hasNewer,
      ...(await this.conversations.latestRun(conversationId)),
      talk: await this.parts.talkOf(conversationId, history.messages),
      messages: history.messages.map((row) => ({
        id: row.id,
        partId: row.partId,
        role: row.role,
        channel: row.channel,
        text: row.text,
        runId: row.runId,
        attachments: attachmentsOf(row.parts).map((part) => ({
          id: part.artifactId,
          name: part.name,
          mime: part.mime,
          size: part.size,
          class: part.class,
        })),
        variantOf: row.variantOf,
        fallback: row.fallback,
        usage: row.usage,
        job: row.job,
        queued: row.queued,
        createdAt: row.createdAt,
      })),
      toolCalls: history.toolCalls,
    };
  }

  @Audit({ skip: true })
  @Post("conversations/:id/messages")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "sendMessage",
    summary: "Send a message; the answer is a run that streams over SSE",
    status: HttpStatus.ACCEPTED,
    response: SentSchema,
    errors: [AgentErrors.AI_BUDGET_CONFIRM_REQUIRED],
  })
  async send(
    @Param("id", { schema: idParam }) conversationId: string,
    @Body({ schema: SendBodySchema }) body: z.output<typeof SendBodySchema>,
  ): Promise<z.output<typeof SentSchema>> {
    const { messageId, runId, queued } = await this.conversations.send(
      conversationId,
      body.text,
      ownerChannel(body.channel),
      {
        attachmentIds: body.attachmentIds,
        overLimit: body.overLimit,
        ...(body.screen !== undefined && { extraParts: [{ type: "screen", path: body.screen }] }),
      },
    );
    return { messageId, runId, queued };
  }

  @Audit({ skip: true })
  @Post("conversations/:id/read")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "markConversationRead",
    summary: "The owner has seen the conversation: it is no longer unread",
    status: HttpStatus.NO_CONTENT,
  })
  read(@Param("id", { schema: idParam }) conversationId: string): Promise<void> {
    return this.conversations.markRead(conversationId);
  }

  @Audit({ skip: true })
  @Post("conversations/:id/regenerate")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "regenerateAnswer",
    summary:
      "Answer the last message again (the old answer stays as variant 1), or try a failed run once more",
    status: HttpStatus.ACCEPTED,
    response: SentSchema,
    errors: [AgentErrors.REGENERATE_NOT_ALLOWED, AgentErrors.AI_BUDGET_CONFIRM_REQUIRED],
  })
  regenerate(
    @Param("id", { schema: idParam }) conversationId: string,
    @Body({ schema: RegenerateBodySchema }) body: z.output<typeof RegenerateBodySchema>,
  ): Promise<z.output<typeof SentSchema>> {
    return this.conversations.regenerate(conversationId, body.model, body.overLimit);
  }
}

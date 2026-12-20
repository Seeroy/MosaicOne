import { AiErrors } from "@mosaic/ai";
import { ArtifactErrors, STORAGE_ERRORS } from "@mosaic/artifacts";
import {
  Audit,
  type Database,
  Endpoint,
  InjectPrisma,
  RequestContext,
  AppError,
  CommonErrors,
} from "@mosaic/core";
import { readVoiceReplies, VoiceRepliesSchema, writeVoiceReplies } from "@mosaic/instance";
import { AttachmentService, MediaErrors } from "@mosaic/media";
import { Body, Controller, Get, HttpCode, HttpStatus, Post, Put } from "@nestjs/common";
import type { z } from "zod";
import {
  AttachmentSchema,
  TranscribeBodySchema,
  TranscriptSchema,
  UploadAttachmentBodySchema,
} from "./agent.schemas.ts";
import { VoiceService } from "./voice.service.ts";
import { TokenSection } from "../auth/token-scope.ts";

const VoiceRepliesBodySchema = VoiceRepliesSchema.meta({ id: "VoiceReplies" });

const bytesOf = (base64: string): Uint8Array => new Uint8Array(Buffer.from(base64, "base64"));

/** an attachment is an artifact first and a message part second (ADR-0016) */
@TokenSection("chats")
@Controller()
export class MediaController {
  constructor(
    private readonly attachments: AttachmentService,
    private readonly voice: VoiceService,
    @InjectPrisma() private readonly prisma: Database,
  ) {}

  @Get("voice/replies")
  @Endpoint({
    operationId: "getVoiceReplies",
    summary: "When the bot answers aloud, in which voice and how fast",
    response: VoiceRepliesBodySchema,
  })
  async replies(): Promise<z.output<typeof VoiceRepliesBodySchema>> {
    return readVoiceReplies(this.prisma, RequestContext.userId());
  }

  @Audit({ action: "ai.voice-replies", category: "settings", resourceType: "ai" })
  @Put("voice/replies")
  @Endpoint({
    operationId: "setVoiceReplies",
    summary: "Change the voice answers; they need a model on the `tts` role",
    response: VoiceRepliesBodySchema,
  })
  async setReplies(
    @Body({ schema: VoiceRepliesBodySchema }) body: z.output<typeof VoiceRepliesBodySchema>,
  ): Promise<z.output<typeof VoiceRepliesBodySchema>> {
    RequestContext.auditNote({
      details: { mode: body.mode, voice: body.voice, speed: body.speed },
    });
    return writeVoiceReplies(this.prisma, RequestContext.userId(), body);
  }

  /** a file never hangs on a conversation of somebody else: that one does not exist */
  private async requireOwnConversation(id: string | undefined): Promise<void> {
    if (id === undefined) return;
    if (!(await this.prisma.conversation.findFirst({ where: { id }, select: { id: true } }))) {
      throw new AppError(CommonErrors.NOT_FOUND);
    }
  }

  @Post("attachments")
  @HttpCode(HttpStatus.CREATED)
  @Endpoint({
    operationId: "uploadAttachment",
    summary: "Upload a file for a message; send its id with the message",
    status: HttpStatus.CREATED,
    response: AttachmentSchema,
    errors: [
      MediaErrors.ATTACHMENT_TOO_LARGE,
      MediaErrors.ATTACHMENT_TYPE_NOT_ALLOWED,
      MediaErrors.ATTACHMENT_UNREADABLE,
      ArtifactErrors.ARTIFACT_QUOTA_EXCEEDED,
      ...STORAGE_ERRORS,
    ],
  })
  async upload(
    @Body({ schema: UploadAttachmentBodySchema }) body: z.output<typeof UploadAttachmentBodySchema>,
  ): Promise<z.output<typeof AttachmentSchema>> {
    await this.requireOwnConversation(body.conversationId);
    const part = await this.attachments.upload({
      fileName: body.fileName,
      mime: body.mime,
      bytes: bytesOf(body.contentBase64),
      conversationId: body.conversationId,
      sourceRef: "web",
    });
    return {
      id: part.artifactId,
      name: part.name,
      mime: part.mime,
      size: part.size,
      class: part.class,
    };
  }

  @Post("voice/transcribe")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "transcribeVoice",
    summary: "Turn a recording into text; the recording is not kept",
    response: TranscriptSchema,
    errors: [
      AiErrors.AI_NOT_CONFIGURED,
      AiErrors.VOICE_TOO_LONG,
      AiErrors.VOICE_FORMAT_UNSUPPORTED,
      MediaErrors.ATTACHMENT_TOO_LARGE,
      MediaErrors.ATTACHMENT_UNREADABLE,
    ],
  })
  async transcribe(
    @Body({ schema: TranscribeBodySchema }) body: z.output<typeof TranscribeBodySchema>,
  ): Promise<z.output<typeof TranscriptSchema>> {
    const text = await this.voice.transcribe(
      { bytes: bytesOf(body.contentBase64), fileName: body.fileName, mime: body.mime },
      "voice:web",
    );
    return { text };
  }
}

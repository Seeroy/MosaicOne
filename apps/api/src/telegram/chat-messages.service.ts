import { rejected } from "./refusals.ts";
import { aiUnavailableReason } from "@mosaic/agent/ai-state";
import { AiErrors } from "@mosaic/ai";
import { AppError, type Database, InjectPrisma } from "@mosaic/core";
import { toLocale } from "@mosaic/i18n";
import { AttachmentService, MediaErrors } from "@mosaic/media";
import {
  botTexts,
  type ChatPort,
  format,
  type MediaOutcome,
  type MessageOrigin,
  type NoAiReason,
  type SendOutcome,
} from "@mosaic/telegram";
import { Injectable, Logger } from "@nestjs/common";
import { VoiceService } from "../agent/voice.service.ts";
import { CaptureService } from "../capture/capture.service.ts";
import { TelegramCaptureService } from "./capture.service.ts";
import type { OwnerSettings } from "../auth/owner-settings.ts";
import { ChatTargets } from "./chat-targets.service.ts";
import { OverLimitService } from "./over-limit.service.ts";

type Files = Parameters<ChatPort["sendFiles"]>[1];
type Voice = Parameters<ChatPort["sendVoice"]>[1];

/** a message of the owner, its files or voice, on the way to a run; call inside the owner's context */
@Injectable()
export class ChatMessages {
  private readonly logger = new Logger("TelegramChatService");

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly attachments: AttachmentService,
    private readonly voice: VoiceService,
    private readonly capture: CaptureService,
    private readonly kept: TelegramCaptureService,
    private readonly overLimit: OverLimitService,
    private readonly targets: ChatTargets,
  ) {}

  /** Why no model will answer in the conversation a message would go to, null when one will */
  private async unavailable(owner: OwnerSettings): Promise<NoAiReason | null> {
    const reason = await aiUnavailableReason(this.prisma, owner.id, owner.timezone);
    // a used up limit does not silence the model, the request is asked about instead
    if (reason === "limit_day" || reason === "limit_period") return null;
    if (reason !== "not_configured") return reason;
    // a chat with a model of its own answers without the role being set
    const own = await this.prisma.conversation.findFirst({
      where: { id: await this.targets.active(owner.id), providerId: { not: null } },
      select: { id: true },
    });
    return own ? null : reason;
  }

  /** A text no model can read is kept and offered as a note, a task or a reminder (spec 6.12) */
  private async offerInstead(
    owner: OwnerSettings,
    telegramId: bigint,
    text: string,
  ): Promise<Extract<SendOutcome, { kind: "no_ai" }> | null> {
    const reason = await this.unavailable(owner);
    if (reason === null || this.capture.available().length === 0) return null;
    return { kind: "no_ai", reason, token: await this.kept.keep(telegramId, text) };
  }

  async send(
    owner: OwnerSettings,
    telegramId: bigint,
    text: string,
    origin: MessageOrigin,
  ): Promise<SendOutcome> {
    const offer = await this.offerInstead(owner, telegramId, text);
    if (offer) return offer;
    const conversationId = await this.targets.active(owner.id);
    const extraParts = await this.targets.originParts(telegramId, conversationId, origin);
    return this.overLimit.start(owner.id, {
      kind: "send",
      conversationId,
      text,
      ...(extraParts.length > 0 && { extraParts }),
    });
  }

  async sendFiles(owner: OwnerSettings, telegramId: bigint, input: Files): Promise<MediaOutcome> {
    const conversationId = await this.targets.active(owner.id);
    try {
      const parts = await Promise.all(
        input.files.map((file) =>
          this.attachments.upload({ ...file, conversationId, sourceRef: "telegram" }),
        ),
      );
      const extraParts = await this.targets.originParts(telegramId, conversationId, input);
      return await this.overLimit.start(owner.id, {
        kind: "send",
        conversationId,
        text: input.text,
        attachmentIds: parts.map((part) => part.artifactId),
        ...(extraParts.length > 0 && { extraParts }),
      });
    } catch (error: unknown) {
      if (error instanceof AppError) return rejected(error);
      throw error;
    }
  }

  async sendVoice(owner: OwnerSettings, telegramId: bigint, input: Voice): Promise<MediaOutcome> {
    const conversationId = await this.targets.active(owner.id);
    let transcript: string | null = null;
    try {
      transcript = await this.voice.transcribe(input.audio, "voice:telegram");
    } catch (error: unknown) {
      if (!(error instanceof AppError)) throw error;
      // without a transcript the model of the chat may still hear the recording itself
      if (!(await this.heardByChat(owner, conversationId, input.audio.bytes, error.code)))
        return this.unheard(owner, input, error.code);
    }
    if (transcript === "") return { kind: "rejected", code: MediaErrors.ATTACHMENT_UNREADABLE };
    // the recording itself is not kept: the text and the Telegram file id are all that stays (docs/spec.md 6.8)
    const said =
      transcript ??
      format(botTexts(toLocale(owner.language)).capture.voiceUnread, {
        seconds: Math.round(input.durationSeconds),
      });
    const text = [input.caption, said].filter(Boolean).join("\n\n");
    const heard = transcript === null ? {} : { transcript };
    const offer = await this.offerInstead(owner, telegramId, text);
    if (offer) return { ...offer, ...heard };
    const outcome = await this.overLimit.start(owner.id, {
      kind: "send",
      conversationId,
      text,
      extraParts: [
        {
          type: "voice",
          telegramFileId: input.telegramFileId,
          durationSeconds: input.durationSeconds,
        },
        ...(await this.targets.originParts(telegramId, conversationId, input)),
      ],
    });
    return { ...outcome, ...heard };
  }

  private async heardByChat(
    owner: OwnerSettings,
    conversationId: string,
    audio: Uint8Array,
    code: string,
  ): Promise<boolean> {
    if (!code.startsWith("AI_") && !code.startsWith("VOICE_")) return false;
    if ((await this.unavailable(owner)) !== null) return false;
    return this.voice.hears(conversationId, audio);
  }

  /** What becomes of a voice message that nothing could hear */
  private async unheard(owner: OwnerSettings, input: Voice, code: string): Promise<MediaOutcome> {
    // the note keeps the way back to the recording
    if (code.startsWith("AI_") && this.capture.available().includes("note"))
      return this.keepVoice(owner, input);
    if (code === AiErrors.AI_NOT_CONFIGURED) return { kind: "no_voice" };
    return { kind: "rejected", code };
  }

  private async keepVoice(owner: OwnerSettings, input: Voice): Promise<MediaOutcome> {
    try {
      const saved = await this.capture.voiceNote(input);
      if (saved.kind !== "saved") return { kind: "no_voice" };
      return {
        kind: "captured",
        outcome: {
          kind: "saved",
          item: saved.item,
          toolCallId: saved.toolCallId,
          undoable: true,
          title: saved.title,
          when: null,
        },
      };
    } catch (error: unknown) {
      if (!(error instanceof AppError)) throw error;
      this.logger.warn(`a voice message of ${owner.id} was not kept: ${error.code}`);
      return { kind: "rejected", code: error.code };
    }
  }
}

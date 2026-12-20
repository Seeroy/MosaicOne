import { randomBytes } from "node:crypto";
import { AppError, type Database, InjectPrisma, InjectRedis } from "@mosaic/core";
import { toLocale } from "@mosaic/i18n";
import { AttachmentService } from "@mosaic/media";
import {
  botTexts,
  type CaptureOutcome,
  type FetchedForward,
  format,
  type ForwardAction,
  type ForwardedItem,
  type ForwardPort,
  type ForwardSave,
} from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { z } from "zod";
import { VoiceService } from "../agent/voice.service.ts";
import type { OwnerSettings } from "../auth/owner-settings.ts";
import { CaptureService } from "../capture/capture.service.ts";
import { asTelegramOwner } from "./as-owner.ts";
import { TelegramCaptureService } from "./capture.service.ts";
import { ownedEntry } from "./owned-entry.ts";

const KEY = (token: string): string => `tg:fwd:${token}`;
const KEPT_SECONDS = 24 * 60 * 60;

const KeptSchema = z.object({
  userId: z.string(),
  items: z.array(
    z.object({
      messageId: z.number(),
      text: z.string(),
      file: z.object({ id: z.string(), name: z.string(), mime: z.string() }).optional(),
      speech: z
        .object({ id: z.string(), name: z.string(), mime: z.string(), seconds: z.number() })
        .optional(),
    }),
  ),
});

type Speech = FetchedForward["speech"][number];

/** what was forwarded waits in Redis until the owner says what to do with it */
@Injectable()
export class TelegramForwardsService implements ForwardPort {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly capture: CaptureService,
    private readonly captured: TelegramCaptureService,
    private readonly attachments: AttachmentService,
    private readonly voice: VoiceService,
  ) {}

  private async keep(userId: string, token: string, items: readonly ForwardedItem[]) {
    await this.redis.set(KEY(token), JSON.stringify({ userId, items }), "EX", KEPT_SECONDS);
  }

  offer(telegramId: bigint, items: readonly ForwardedItem[]) {
    return asTelegramOwner(this.prisma, telegramId, null, async (owner) => {
      const token = randomBytes(12).toString("base64url");
      await this.keep(owner.id, token, items);
      const saves = this.capture
        .available()
        .filter((item): item is ForwardSave => item !== "reminder");
      const actions: ForwardAction[] = [...saves, "read"];
      return { token, actions };
    });
  }

  take(telegramId: bigint, token: string): Promise<readonly ForwardedItem[] | null> {
    return asTelegramOwner<readonly ForwardedItem[] | null>(
      this.prisma,
      telegramId,
      null,
      async (owner) => {
        const raw = await this.redis.getdel(KEY(token));
        const kept = ownedEntry(raw, KeptSchema, owner.id);
        if (!kept) return null;
        return kept.items.map(({ messageId, text, file, speech }) => ({
          messageId,
          text,
          ...(file && { file }),
          ...(speech && { speech }),
        }));
      },
    );
  }

  restore(telegramId: bigint, token: string, items: readonly ForwardedItem[]): Promise<void> {
    return asTelegramOwner(this.prisma, telegramId, undefined, (owner) =>
      this.keep(owner.id, token, items),
    );
  }

  save(telegramId: bigint, as: ForwardSave, forwarded: FetchedForward): Promise<CaptureOutcome> {
    return asTelegramOwner<CaptureOutcome>(
      this.prisma,
      telegramId,
      { kind: "gone" },
      async (owner) => {
        try {
          const [only, ...others] = forwarded.speech;
          const alone = !others.length && !forwarded.files.length && forwarded.text === "";
          const heard: string[] = [];
          for (const said of forwarded.speech) {
            const words = await this.transcribe(said);
            // a lone recording nobody can hear now is transcribed later, as the owner's own is
            if (words === null && alone && as === "note" && only) return this.keepVoice(only);
            heard.push(
              [said.caption, words ?? this.unheard(owner, said)].filter(Boolean).join("\n"),
            );
          }
          const text = await this.written(owner, forwarded, heard);
          return await this.captured.saveForwarded(telegramId, as, text);
        } catch (error: unknown) {
          if (error instanceof AppError) return { kind: "rejected", code: error.code };
          throw error;
        }
      },
    );
  }

  /** the words, then the files as artifacts the record links to (ADR-0016) */
  private async written(
    owner: OwnerSettings,
    { text, files }: FetchedForward,
    heard: readonly string[],
  ): Promise<string> {
    const words = [text, ...heard].filter(Boolean);
    const links: string[] = [];
    for (const file of files) {
      const part = await this.attachments.upload({ ...file, sourceRef: "telegram" });
      links.push(
        format(botTexts(toLocale(owner.language)).forward.file, {
          name: part.name,
          url: `/artifacts?open=${part.artifactId}`,
        }),
      );
    }
    // the first line becomes the title, which a link would read badly as
    const head = words.length > 0 ? words : [files.map((file) => file.fileName).join(", ")];
    return [...head, ...links].join("\n\n");
  }

  private async transcribe(said: Speech): Promise<string | null> {
    try {
      return (await this.voice.transcribe(said.audio, "voice:telegram")) || null;
    } catch (error: unknown) {
      if (error instanceof AppError) return null;
      throw error;
    }
  }

  private unheard(owner: OwnerSettings, said: Speech): string {
    return format(botTexts(toLocale(owner.language)).capture.voiceKept, {
      seconds: Math.round(said.durationSeconds),
      file: said.telegramFileId,
    });
  }

  private async keepVoice(said: Speech): Promise<CaptureOutcome> {
    const saved = await this.capture.voiceNote({ ...said, forwarded: true });
    if (saved.kind !== "saved") return { kind: "gone" };
    return {
      kind: "saved",
      item: saved.item,
      toolCallId: saved.toolCallId,
      undoable: true,
      title: saved.title,
      when: null,
    };
  }
}

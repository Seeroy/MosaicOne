import {
  moduleToolHost,
  ownerCallId,
  type OwnerChannel,
  titleOfCall,
  toolResultText,
  UNDO_WINDOW_MS,
} from "@mosaic/agent";
import { PrismaToolCalls } from "@mosaic/agent/tool-calls";
import { AppError, type Database, InjectPrisma, RequestContext, runAsSystem } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { toLocale } from "@mosaic/i18n";
import { utcToLocal } from "@mosaic/scheduler";
import { botTexts, format } from "@mosaic/telegram";
import type { CaptureItem } from "@mosaic/telegram";
import { Injectable, Logger } from "@nestjs/common";
import { z } from "zod";
import { ConversationsService } from "../agent/conversations.service.ts";
import { VoiceService } from "../agent/voice.service.ts";
import type { OwnerSettings } from "../auth/owner-settings.ts";
import { CaptureErrors } from "./capture.errors.ts";
import { recordExchange } from "./capture-exchange.ts";
import { CAPTURE_TOOLS, draftCapture, wordWhen } from "./draft.ts";

const MadeSchema = z.object({ id: z.string() });

interface Saved {
  item: CaptureItem;
  toolCallId: string;
  title: string;
  when: string | null;
}

export type CaptureResult = ({ kind: "saved" } & Saved) | { kind: "needs_date"; title: string };

/** no model: the module tool runs as a reversible write with "Undo" and audit (docs/spec.md 6.12) */
@Injectable()
export class CaptureService {
  private readonly logger = new Logger(CaptureService.name);

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly conversations: ConversationsService,
    private readonly voice: VoiceService,
  ) {}

  /** The kinds whose module is installed and on */
  available(): CaptureItem[] {
    return (["note", "task", "reminder"] as const).filter(
      (item) => this.modules.toolInfo(CAPTURE_TOOLS[item]) !== undefined,
    );
  }

  private owner(userId: string): Promise<OwnerSettings> {
    return runAsSystem(() =>
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { id: true, language: true, timezone: true, role: true },
      }),
    );
  }

  async create(request: {
    item: CaptureItem;
    text: string;
    channel: OwnerChannel;
    at?: string | undefined;
    /** the words were written by somebody else and forwarded */
    forwarded?: boolean | undefined;
    /** the title and the body are already worded by the hub, nothing is read out of them */
    note?: { title: string; body: string } | undefined;
    /** told the id of the record the module made */
    made?: ((id: string) => void) | undefined;
  }): Promise<CaptureResult> {
    const owner = await this.owner(RequestContext.userId());
    const draft = request.note
      ? {
          kind: "call" as const,
          tool: CAPTURE_TOOLS.note,
          input: request.note,
          title: request.note.title,
          when: null,
        }
      : draftCapture(request.item, request.text, {
          now: new Date(),
          timeZone: owner.timezone,
          at: request.at,
        });
    if (draft.kind === "needs_date") return draft;
    const spec = this.modules.toolInfo(draft.tool);
    if (!spec) throw new AppError(CaptureErrors.CAPTURE_UNAVAILABLE);
    const context = { userId: owner.id, locale: owner.language, timeZone: owner.timezone };
    const title = await titleOfCall(moduleToolHost(this.modules), spec, draft.input, context);
    let output: unknown;
    try {
      output = await this.modules.callTool(draft.tool, draft.input, context);
    } catch (error: unknown) {
      this.logger.warn(`${draft.tool} refused a capture: ${String(error)}`);
      throw new AppError(CaptureErrors.CAPTURE_FAILED, { cause: error });
    }
    const made = MadeSchema.safeParse(output);
    if (made.success) request.made?.(made.data.id);
    const undoUntil = new Date(Date.now() + UNDO_WINDOW_MS);
    const language = toLocale(owner.language);
    const texts = botTexts(language).capture;
    const saved = { note: texts.savedNote, task: texts.savedTask, reminder: texts.savedReminder };
    const answer = [
      format(saved[request.item], { title: draft.title }),
      draft.when === null ? "" : format(texts.when, { when: wordWhen(draft.when, language) }),
    ]
      .filter(Boolean)
      .join("\n");
    const runId = await recordExchange(
      this.prisma,
      (await this.conversations.main()).id,
      request.channel,
      request.text,
      answer,
      request.forwarded,
    );
    const call = await new PrismaToolCalls(this.prisma).create({
      runId,
      callId: ownerCallId(request.channel),
      name: draft.tool,
      title,
      kind: "write",
      input: draft.input,
      status: "ok",
      output: toolResultText(output, []),
      reversible: spec.reversible,
      undoUntil: spec.reversible ? undoUntil : null,
    });
    return {
      kind: "saved",
      item: request.item,
      toolCallId: call.id,
      title: draft.title,
      when: draft.when,
    };
  }

  /** nothing can transcribe it now, so the note is transcribed later */
  async voiceNote(voice: {
    telegramFileId: string;
    durationSeconds: number;
    caption?: string | undefined;
    forwarded?: boolean | undefined;
  }): Promise<CaptureResult> {
    const owner = await this.owner(RequestContext.userId());
    const language = toLocale(owner.language);
    const texts = botTexts(language).capture;
    const time = utcToLocal(new Date(), owner.timezone).slice(11, 16);
    const title = format(texts.voiceTitle, { time });
    const words = { seconds: Math.round(voice.durationSeconds), file: voice.telegramFileId };
    const pendingText = format(texts.voiceBody, words);
    let noteId: string | undefined;
    const result = await this.create({
      item: "note",
      text: [title, voice.caption].filter(Boolean).join("\n"),
      channel: "telegram",
      forwarded: voice.forwarded,
      note: { title, body: [voice.caption, pendingText].filter(Boolean).join("\n\n") },
      made: (id) => {
        noteId = id;
      },
    });
    if (noteId !== undefined) {
      try {
        await this.voice.later({
          userId: owner.id,
          noteId,
          telegramFileId: voice.telegramFileId,
          pendingTitle: title,
          pendingText,
          doneTitle: format(texts.voiceDoneTitle, { time }),
          keptText: format(texts.voiceKept, words),
        });
      } catch (error: unknown) {
        // the note is saved either way, only the transcript will not come by itself
        this.logger.warn(`a transcription was not queued: ${String(error)}`);
      }
    }
    return result;
  }
}

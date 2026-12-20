import { toLocale } from "@mosaic/i18n";
import { exhaustedLimit } from "@mosaic/agent";
import { transcribeRecording, type VoiceDeps } from "@mosaic/agent/voice";
import {
  transcribeLater,
  VOICE_QUEUE_NAME,
  type VoiceLaterJob,
  VoiceLaterJobSchema,
  type VoiceLaterPorts,
} from "@mosaic/agent/voice-later";
import { sniffAudio } from "@mosaic/ai";
import {
  type Database,
  InjectPrisma,
  InjectRedis,
  loadModuleScope,
  recordAudit,
  runAsUser,
} from "@mosaic/core";
import type { User } from "@mosaic/db";
import { ModuleManager } from "@mosaic/module-runtime";
import { refType } from "@mosaic/sdk";
import { botTexts, errorTexts } from "@mosaic/telegram";
import {
  type DynamicModule,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import { Worker } from "bullmq";
import type { Redis } from "ioredis";
import { z } from "zod";
import { TelegramOutbox, type TelegramOutboxOptions } from "./telegram-outbox.ts";
import { modelCalls, type ModelWorkerOptions } from "./model-calls.ts";

const OPTIONS = Symbol("VOICE_WORKER_OPTIONS");
const EXCERPT_CHARS = 200;
const FoundSchema = z.object({ notes: z.array(z.object({ id: z.string() })) });
const NoteSchema = z.object({ title: z.string(), body: z.string() });
const MIME = {
  wav: "audio/wav",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  flac: "audio/flac",
  m4a: "audio/mp4",
  aac: "audio/aac",
  aiff: "audio/aiff",
  webm: "audio/webm",
} as const;

export interface VoiceWorkerOptions extends ModelWorkerOptions {
  telegram: TelegramOutboxOptions;
}

type Owner = Pick<User, "id" | "language" | "timezone">;

/** voice messages saved as notes while nothing could hear them (docs/spec.md 6.12) */
@Injectable()
class VoiceLaterWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Voice");
  private readonly telegram: TelegramOutbox;
  private readonly deps: VoiceDeps;
  private worker: Worker | undefined;

  constructor(
    @Inject(OPTIONS) private readonly options: VoiceWorkerOptions,
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() redis: Redis,
    private readonly modules: ModuleManager,
  ) {
    this.telegram = new TelegramOutbox(prisma, options.telegram);
    this.deps = {
      prisma,
      ...modelCalls(options, redis),
    };
  }

  async onModuleInit(): Promise<void> {
    // notes and the providers of modules are there once the modules have activated
    await this.modules.whenReady();
    this.worker = new Worker(
      VOICE_QUEUE_NAME,
      async (job) => {
        const data = VoiceLaterJobSchema.parse(job.data);
        const lastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
        await runAsUser(data.userId, { type: "user", id: data.userId }, async () => {
          await loadModuleScope(this.prisma);
          const owner = await this.prisma.user.findFirst({
            where: { id: data.userId, blockedAt: null },
            select: { id: true, language: true, timezone: true },
          });
          if (owner) await transcribeLater(this.portsFor(owner, data), data, lastAttempt);
        });
      },
      { connection: { url: this.options.redisUrl } },
    );
    this.worker.on("failed", (job, error) =>
      this.logger.warn(`transcription ${job?.id} is not done yet: ${error.message}`),
    );
  }

  private portsFor(owner: Owner, job: VoiceLaterJob): VoiceLaterPorts {
    const call = (name: string, input: unknown): Promise<unknown> => {
      if (!this.modules.toolInfo(name)) throw new Error(`${name} is not available`);
      return this.modules.callTool(name, input, {
        userId: owner.id,
        locale: owner.language,
        timeZone: owner.timezone,
      });
    };
    const language = toLocale(owner.language);
    return {
      findNote: async () => {
        // the note still names the file, in the archive too; a deleted one is simply not found
        for (const archived of [false, true]) {
          const found = FoundSchema.parse(
            await call("notes.search", { query: job.telegramFileId, archived, limit: 50 }),
          );
          if (found.notes.some((note) => note.id === job.noteId))
            return NoteSchema.parse(await call("notes.get", { id: job.noteId }));
        }
        return null;
      },
      download: (fileId) => this.telegram.download(fileId),
      transcribe: async (bytes) => {
        // nobody is there to confirm a spend over the limit
        if ((await exhaustedLimit(this.prisma, owner.id, owner.timezone, new Date())) !== null)
          throw new Error("a spending limit is used up");
        const format = sniffAudio(bytes) ?? "ogg";
        return transcribeRecording(
          this.deps,
          { bytes, fileName: `voice.${format}`, mime: MIME[format] },
          "voice:later",
        );
      },
      updateNote: async (id, note) => {
        await call("notes.update", { id, ...note });
        await recordAudit(this.prisma, {
          userId: owner.id,
          action: "tool.notes.update",
          category: "tool",
          source: "system",
          actor: "system",
          moduleId: "notes",
          resourceType: "note",
          resourceId: id,
          resourceName: note.title,
          details: { reason: "voice transcribed later" },
          result: "success",
        });
      },
      tell: async (result) => {
        const texts = botTexts(language).capture;
        const problem = result.kind === "gave_up" ? errorTexts(language, result.code) : null;
        await this.prisma.notification.create({
          data: {
            userId: owner.id,
            source: "core",
            title: result.kind === "done" ? texts.voiceDone : texts.voiceGaveUp,
            body:
              result.kind === "done"
                ? result.text.slice(0, EXCERPT_CHARS)
                : problem
                  ? `${problem.title}. ${problem.action}`
                  : result.code,
            ref: { type: refType("mosaic.notes", "note"), id: job.noteId },
          },
        });
      },
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close();
  }
}

@Module({})
export class VoiceModule {
  static forRoot(options: VoiceWorkerOptions): DynamicModule {
    return {
      module: VoiceModule,
      providers: [{ provide: OPTIONS, useValue: options }, VoiceLaterWorker],
    };
  }
}

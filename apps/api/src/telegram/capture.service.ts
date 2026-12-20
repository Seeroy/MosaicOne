import { randomBytes } from "node:crypto";
import {
  AppError,
  type Database,
  InjectPrisma,
  InjectRedis,
  loadModuleScope,
  runAsSystem,
  runAsUser,
} from "@mosaic/core";
import type { CaptureItem, CaptureOutcome, CapturePort, CapturePreset } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { z } from "zod";
import { CaptureService } from "../capture/capture.service.ts";
import { presetTime, readDate, wordWhen } from "../capture/draft.ts";
import type { OwnerSettings } from "../auth/owner-settings.ts";
import { ownedEntry } from "./owned-entry.ts";

const KEPT_KEY = (token: string): string => `tg:cap:${token}`;
const WAIT_KEY = (userId: string): string => `tg:cap:wait:${userId}`;
const KEPT_SECONDS = 24 * 60 * 60;
/** how long a reply is read as the date a reminder asked for */
const WAIT_SECONDS = 10 * 60;
const KeptSchema = z.object({ userId: z.string(), text: z.string() });

/** quick capture from the bot: a text waits in Redis until the owner picks what to save it as */
@Injectable()
export class TelegramCaptureService implements CapturePort {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly capture: CaptureService,
  ) {}

  private async asSender<T>(
    telegramId: bigint,
    fallback: T,
    work: (owner: OwnerSettings) => Promise<T>,
  ): Promise<T> {
    const owner = await runAsSystem(() =>
      this.prisma.user.findFirst({
        where: { telegramId, blockedAt: null },
        select: { id: true, language: true, timezone: true, role: true },
      }),
    );
    if (!owner) return fallback;
    return runAsUser(owner.id, { type: "user", id: owner.id }, async () => {
      await loadModuleScope(this.prisma);
      return work(owner);
    });
  }

  private async hold(owner: OwnerSettings, text: string, token?: string): Promise<string> {
    const key = token ?? randomBytes(12).toString("base64url");
    await this.redis.set(
      KEPT_KEY(key),
      JSON.stringify({ userId: owner.id, text }),
      "EX",
      KEPT_SECONDS,
    );
    return key;
  }

  private async held(owner: OwnerSettings, token: string, take: boolean): Promise<string | null> {
    const raw = take
      ? await this.redis.getdel(KEPT_KEY(token))
      : await this.redis.get(KEPT_KEY(token));
    return ownedEntry(raw, KeptSchema, owner.id)?.text ?? null;
  }

  private async attempt(
    owner: OwnerSettings,
    request: Parameters<CaptureService["create"]>[0],
    token?: string,
  ): Promise<CaptureOutcome> {
    try {
      const result = await this.capture.create(request);
      if (result.kind === "needs_date") {
        const kept = await this.hold(owner, request.text, token);
        await this.redis.set(WAIT_KEY(owner.id), kept, "EX", WAIT_SECONDS);
        return { kind: "needs_date", token: kept, title: result.title };
      }
      await this.redis.del(WAIT_KEY(owner.id));
      return {
        kind: "saved",
        item: result.item,
        toolCallId: result.toolCallId,
        undoable: true,
        title: result.title,
        when: result.when === null ? null : wordWhen(result.when, owner.language),
      };
    } catch (error: unknown) {
      if (!(error instanceof AppError)) throw error;
      // the text stays, so another button can still save it
      if (token !== undefined) await this.hold(owner, request.text, token);
      return { kind: "rejected", code: error.code };
    }
  }

  save(telegramId: bigint, item: CaptureItem, text: string): Promise<CaptureOutcome> {
    return this.asSender<CaptureOutcome>(telegramId, { kind: "gone" }, (owner) =>
      this.attempt(owner, { item, text, channel: "telegram" }),
    );
  }

  /** words somebody else wrote, saved as the owner chose */
  saveForwarded(telegramId: bigint, item: CaptureItem, text: string): Promise<CaptureOutcome> {
    return this.asSender<CaptureOutcome>(telegramId, { kind: "gone" }, (owner) =>
      this.attempt(owner, { item, text, channel: "telegram", forwarded: true }),
    );
  }

  choose(telegramId: bigint, token: string, item: CaptureItem): Promise<CaptureOutcome> {
    return this.asSender<CaptureOutcome>(telegramId, { kind: "gone" }, async (owner) => {
      // taken, not read: two presses must not save twice
      const text = await this.held(owner, token, true);
      if (text === null) return { kind: "gone" };
      return this.attempt(owner, { item, text, channel: "telegram" }, token);
    });
  }

  schedule(telegramId: bigint, token: string, preset: CapturePreset): Promise<CaptureOutcome> {
    return this.asSender<CaptureOutcome>(telegramId, { kind: "gone" }, async (owner) => {
      const text = await this.held(owner, token, true);
      if (text === null) return { kind: "gone" };
      const at = presetTime(preset, new Date(), owner.timezone);
      return this.attempt(owner, { item: "reminder", text, channel: "telegram", at }, token);
    });
  }

  dated(telegramId: bigint, reply: string) {
    return this.asSender<CaptureOutcome | { kind: "unread"; token: string } | null>(
      telegramId,
      null,
      async (owner) => {
        const token = await this.redis.get(WAIT_KEY(owner.id));
        if (token === null || reply.startsWith("/")) return null;
        const at = readDate(reply, new Date(), owner.timezone);
        if (at === null) {
          return (await this.held(owner, token, false)) === null ? null : { kind: "unread", token };
        }
        const text = await this.held(owner, token, true);
        if (text === null) return null;
        return this.attempt(owner, { item: "reminder", text, channel: "telegram", at }, token);
      },
    );
  }

  async cancel(telegramId: bigint, token: string): Promise<void> {
    await this.asSender(telegramId, undefined, async (owner) => {
      if ((await this.held(owner, token, false)) === null) return;
      await this.redis.del(KEPT_KEY(token), WAIT_KEY(owner.id));
    });
  }

  keep(telegramId: bigint, text: string): Promise<string> {
    return this.asSender(telegramId, "", (owner) => this.hold(owner, text));
  }
}

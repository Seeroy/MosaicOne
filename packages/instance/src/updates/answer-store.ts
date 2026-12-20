import { type Database, redact } from "@mosaic/core";
import type { Prisma } from "@mosaic/db";
import { z } from "zod";
import { readSetting, writeSetting } from "../settings.ts";
import { RemoteFailure } from "./remote.ts";

const RETRY_MS = 5 * 60 * 1000;

const StoredSchema = z.object({
  url: z.string(),
  checkedAt: z.iso.datetime(),
  failed: z.boolean(),
  value: z.unknown(),
});

export interface KeptAnswer<T> {
  /** the last good answer, null when there has been none */
  value: T | null;
  /** the last attempt, good or not */
  checkedAt: Date | null;
  /** the last attempt brought nothing; `value` is then older */
  failed: boolean;
}

/** What an address answered, kept in the database: asked again when it grows old, still there when it is down */
export class AnswerStore<T extends Prisma.InputJsonValue> {
  constructor(
    private readonly prisma: Database,
    private readonly key: string,
    private readonly schema: z.ZodType<T>,
    private readonly url: string,
    private readonly ask: () => Promise<unknown>,
    /** told why the address gave nothing */
    private readonly warn: (message: string) => void,
  ) {}

  private asking: Promise<KeptAnswer<T>> | null = null;

  private async last(): Promise<KeptAnswer<T>> {
    const row = await readSetting(this.prisma, this.key, StoredSchema.nullable(), null);
    // an answer of another address says nothing about this one
    if (row?.url !== this.url) return { value: null, checkedAt: null, failed: false };
    const value = this.schema.nullable().safeParse(row.value);
    if (!value.success) return { value: null, checkedAt: null, failed: false };
    return { value: value.data, checkedAt: new Date(row.checkedAt), failed: row.failed };
  }

  async read(maxAgeMs: number, now: Date = new Date()): Promise<KeptAnswer<T>> {
    const kept = await this.last();
    const age = kept.checkedAt ? now.getTime() - kept.checkedAt.getTime() : Infinity;
    return age < (kept.failed ? Math.min(RETRY_MS, maxAgeMs) : maxAgeMs) ? kept : this.refresh(now);
  }

  /** Everyone who asks meanwhile gets the same answer */
  refresh(now: Date = new Date()): Promise<KeptAnswer<T>> {
    this.asking ??= this.askNow(now).finally(() => {
      this.asking = null;
    });
    return this.asking;
  }

  private async askNow(now: Date): Promise<KeptAnswer<T>> {
    let value: T | null;
    let failed = false;
    try {
      value = this.schema.parse(await this.ask());
    } catch (error: unknown) {
      if (!(error instanceof RemoteFailure || error instanceof z.ZodError)) throw error;
      this.warn(redact(`${this.url}: ${error.message}`));
      value = (await this.last()).value;
      failed = true;
    }
    const checkedAt = now.toISOString();
    await writeSetting(this.prisma, this.key, { url: this.url, checkedAt, failed, value });
    return { value, checkedAt: now, failed };
  }
}

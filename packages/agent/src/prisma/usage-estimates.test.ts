import { describe, expect, test } from "bun:test";
import type { UsageRecord } from "@mosaic/ai";
import {
  estimatingSink,
  recordingSeconds,
  recordingTokens,
  textTokens,
} from "./usage-estimates.ts";

const row = (promptTokens: number): UsageRecord => ({
  providerId: "provider",
  model: "model",
  promptTokens,
  completionTokens: 0,
  cachedTokens: 0,
  reasoningTokens: 0,
  billed: null,
  billedUnit: null,
  costUsd: 0,
  costRub: 0,
});

describe("estimates of calls without token counts", () => {
  test("Cyrillic takes twice the tokens of Latin text", () => {
    expect(textTokens("abcdefgh")).toBe(2);
    expect(textTokens("абвгдежз")).toBe(4);
  });

  test("a recording is measured by its length, read from the WAV header", () => {
    // 3 seconds of 16 kHz mono PCM16
    const wav = new Uint8Array(44 + 96_000);
    wav.set(new TextEncoder().encode("RIFF"), 0);
    wav.set(new TextEncoder().encode("WAVE"), 8);
    new DataView(wav.buffer).setUint32(28, 32_000, true);
    expect(recordingSeconds(wav)).toBe(3);
    expect(recordingTokens(3, "")).toEqual({ promptTokens: 96, completionTokens: 0 });
  });

  test("a row without tokens gets the estimate, a counted one is written as it came", async () => {
    const written: UsageRecord[] = [];
    const rows = estimatingSink({ record: async (entry) => void written.push(entry) });
    await rows.sink.record(row(7));
    await rows.sink.record(row(0));
    expect(written.map((entry) => entry.promptTokens)).toEqual([7]);
    await rows.flush({ promptTokens: 40, completionTokens: 2 });
    expect(written.map((entry) => entry.promptTokens)).toEqual([7, 40]);
  });
});

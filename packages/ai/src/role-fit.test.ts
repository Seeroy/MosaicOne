import { describe, expect, test } from "bun:test";
import { guessModel } from "./heuristics.ts";
import { rolesFitting } from "./role-fit.ts";

const fits = (id: string) => rolesFitting(guessModel(id));

describe("the roles a model looks made for", () => {
  test("a model that talks fits the talking roles, and vision only when it sees", () => {
    expect(fits("acme-large")).toEqual(["chat", "fast", "search"]);
    expect(fits("gpt-4o-mini")).toEqual(["chat", "fast", "search", "vision"]);
    expect(rolesFitting({ ...guessModel("acme-large"), tools: false })).toEqual(["chat", "fast"]);
  });

  test("models for pictures, speech and recordings stay out of the chat", () => {
    expect(fits("dall-e-3")).toEqual(["image"]);
    expect(fits("acme/flash-image")).toEqual(["image"]);
    expect(fits("gpt-4o-mini-tts")).toEqual(["tts"]);
    expect(fits("whisper-1")).toEqual(["voice"]);
    expect(fits("text-embedding-3-small")).toEqual([]);
    expect(rolesFitting({ ...guessModel("speechkit-v1"), stt: true })).toEqual(["voice", "tts"]);
  });

  test("a model that takes audio in the chat also fits the voice", () => {
    expect(rolesFitting({ ...guessModel("acme-hears"), audio: true })).toContain("voice");
  });
});

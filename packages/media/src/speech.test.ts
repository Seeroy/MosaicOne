import { describe, expect, test } from "bun:test";
import { asksForVoice, cutAtSentence, plainForSpeech, wantsVoice } from "./speech.ts";

describe("when the owner wants to hear the answer", () => {
  test("the request is recognised in both languages and not in a mere mention of voice", () => {
    for (const text of [
      "ответь голосом",
      "Что там сегодня? Ответь мне голосом",
      "reply with voice please",
    ])
      expect(asksForVoice(text)).toBe(true);
    expect(asksForVoice("расшифруй голосовое")).toBe(false);
    expect(asksForVoice("what is a voice role")).toBe(false);
  });

  test("each mode adds to the one before it, and never means never", () => {
    const plain = { text: "привет", spoken: false };
    const spoken = { text: "привет", spoken: true };
    const asked = { text: "ответь голосом", spoken: false };
    expect([plain, spoken, asked].map((t) => wantsVoice("never", t))).toEqual([
      false,
      false,
      false,
    ]);
    expect([plain, spoken, asked].map((t) => wantsVoice("command", t))).toEqual([
      false,
      false,
      true,
    ]);
    expect([plain, spoken, asked].map((t) => wantsVoice("voice", t))).toEqual([false, true, true]);
    expect([plain, spoken, asked].map((t) => wantsVoice("always", t))).toEqual([true, true, true]);
  });
});

describe("what is said aloud", () => {
  test("marks, code and addresses are not read out", () => {
    expect(
      plainForSpeech(
        "## Plan\n- **First** [page](https://acme.test/a)\n```ts\nx()\n```\nhttps://acme.test",
      ),
    ).toBe("Plan\nFirst page");
  });

  test("a cut ends with a sentence where it can", () => {
    expect(cutAtSentence("One two three. Four five six seven.", 20)).toBe("One two three.");
    expect(cutAtSentence("short", 20)).toBe("short");
  });
});

import { describe, expect, test } from "bun:test";
import { DEFAULT_NEW_PART_AFTER_HOURS, silenceEndsPart, type TalkState } from "./parts.ts";

const now = new Date("2026-12-04T12:00:00Z");
const ago = (hours: number): Date => new Date(now.getTime() - hours * 60 * 60 * 1000);
const state = (patch: Partial<TalkState>): TalkState => ({
  afterHours: DEFAULT_NEW_PART_AFTER_HOURS,
  lastTalkAt: ago(11),
  resumedAt: null,
  ...patch,
});

describe("silence ends a part of the main conversation", () => {
  test("from the set number of hours on, and not a moment earlier", () => {
    expect(silenceEndsPart(state({ lastTalkAt: ago(10) }), now)).toBe(true);
    expect(silenceEndsPart(state({ lastTalkAt: ago(9.99) }), now)).toBe(false);
    expect(silenceEndsPart(state({ afterHours: 24 }), now)).toBe(false);
  });

  test("never when it is switched off or the part is empty", () => {
    expect(silenceEndsPart(state({ afterHours: null }), now)).toBe(false);
    expect(silenceEndsPart(state({ lastTalkAt: null }), now)).toBe(false);
  });

  test("a part the owner just went back to counts from that moment", () => {
    expect(silenceEndsPart(state({ resumedAt: ago(1) }), now)).toBe(false);
    expect(silenceEndsPart(state({ resumedAt: ago(10.5) }), now)).toBe(true);
  });
});

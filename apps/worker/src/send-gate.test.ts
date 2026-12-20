import { describe, expect, test } from "bun:test";
import { createSendGate } from "./send-gate.ts";

describe("send gate", () => {
  test("lets one attempt a day through, whatever came of it", () => {
    const gate = createSendGate();
    expect(gate.closed(0)).toBe(false);
    gate.mark(0);
    expect(gate.closed(60_000)).toBe(true);
    expect(gate.closed(24 * 60 * 60 * 1000 - 1)).toBe(true);
    expect(gate.closed(24 * 60 * 60 * 1000)).toBe(false);
  });
});

import { describe, expect, test } from "bun:test";
import { endsAt, type FocusClock, parseFocusCommand, remainingMs, workedMs } from "./focus.ts";

const at = (clock: string): Date => new Date(`2030-03-04T${clock}:00Z`);
const session: FocusClock = {
  plannedMinutes: 25,
  startedAt: at("10:00"),
  pausedAt: null,
  pausedMs: 0,
  endedAt: null,
};

describe("the clock of a focus session", () => {
  test("a running session counts down to its end", () => {
    expect(workedMs(session, at("10:10"))).toBe(600_000);
    expect(endsAt(session, at("10:10"))).toEqual(at("10:25"));
  });

  test("a pause stops it and finished pauses move the end", () => {
    const paused = { ...session, pausedAt: at("10:10") };
    expect(remainingMs(paused, at("11:00"))).toBe(900_000);
    const resumed = { ...session, pausedMs: 20 * 60_000 };
    expect(endsAt(resumed, at("10:30"))).toEqual(at("10:45"));
    expect(remainingMs(resumed, at("12:00"))).toBe(0);
  });
});

describe("/focus", () => {
  test("reads minutes, a task and the words that control a session", () => {
    expect(parseFocusCommand("")).toEqual({ action: "start", minutes: 25, query: "" });
    expect(parseFocusCommand("50 отчёт Acme")).toEqual({
      action: "start",
      minutes: 50,
      query: "отчёт Acme",
    });
    expect(parseFocusCommand("50 мин отчёт").query).toBe("отчёт");
    expect(parseFocusCommand("report").query).toBe("report");
    expect(parseFocusCommand("999").minutes).toBe(240);
    expect(parseFocusCommand("Стоп").action).toBe("stop");
    expect(parseFocusCommand("pause").action).toBe("pause");
  });
});

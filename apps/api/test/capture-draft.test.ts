import { describe, expect, test } from "bun:test";
import { draftCapture, presetTime, readDate, wordWhen } from "../src/capture/draft.ts";

const zone = "Europe/Moscow";
// Thursday 3 December 2026, 11:00 in Moscow
const now = new Date("2026-12-03T08:00:00Z");
const options = { now, timeZone: zone };

describe("a note", () => {
  test("is titled by its first line and keeps the whole text", () => {
    expect(draftCapture("note", "  Ideas for Acme\nlaunch on friday ", options)).toEqual({
      kind: "call",
      tool: "notes.create",
      input: { title: "Ideas for Acme", body: "Ideas for Acme\nlaunch on friday" },
      title: "Ideas for Acme",
      when: null,
    });
  });

  test("a long first line is cut to what the module takes", () => {
    const draft = draftCapture("note", "x".repeat(500), options);
    expect(draft.kind === "call" && draft.title.length).toBe(200);
  });
});

describe("a task", () => {
  test("takes the day out of the words and keeps what was said", () => {
    expect(draftCapture("task", "send the report tomorrow", options)).toMatchObject({
      input: { title: "send the report", notes: "send the report tomorrow", dueOn: "2026-12-04" },
      when: "2026-12-04",
    });
  });

  test("without a date has none, and no notes repeating the title", () => {
    const draft = draftCapture("task", "buy milk", options);
    expect(draft.kind === "call" && draft.input).toEqual({ title: "buy milk" });
  });
});

describe("a reminder", () => {
  test("reads the moment in the owner's zone", () => {
    expect(draftCapture("reminder", "завтра в 18:30 позвонить в Acme", options)).toMatchObject({
      tool: "reminders.create",
      input: { text: "позвонить в Acme", at: "2026-12-04T18:30" },
    });
  });

  test("a day without a time means the morning", () => {
    expect(draftCapture("reminder", "pay the invoice on friday", options)).toMatchObject({
      input: { at: "2026-12-04T09:00" },
    });
  });

  test("asks when there is no date, or the moment has passed", () => {
    expect(draftCapture("reminder", "water the plants", options)).toEqual({
      kind: "needs_date",
      title: "water the plants",
    });
    expect(draftCapture("reminder", "today at 9:00 stand up", options).kind).toBe("needs_date");
    expect(draftCapture("reminder", "stand up", { ...options, at: "2026-12-03T10:00" }).kind).toBe(
      "needs_date",
    );
  });

  test("the time of the form wins over the words", () => {
    expect(
      draftCapture("reminder", "tomorrow call", { ...options, at: "2026-12-10T12:00" }),
    ).toMatchObject({ input: { text: "call", at: "2026-12-10T12:00" } });
  });
});

describe("the question about the time", () => {
  test("the buttons are in the future of the owner's wall clock", () => {
    expect(presetTime("evening", now, zone)).toBe("2026-12-03T19:00");
    expect(presetTime("evening", new Date("2026-12-03T18:00:00Z"), zone)).toBe("2026-12-04T19:00");
    expect(presetTime("hour", now, zone)).toBe("2026-12-03T12:00");
    expect(presetTime("tomorrow", now, zone)).toBe("2026-12-04T09:00");
    expect(presetTime("week", now, zone)).toBe("2026-12-10T09:00");
  });

  test("a reply is read as a date only when it names a future one", () => {
    expect(readDate("в пятницу в 18:00", now, zone)).toBe("2026-12-04T18:00");
    expect(readDate("whenever", now, zone)).toBeNull();
    expect(readDate("01.01.2020", now, zone)).toBeNull();
  });

  test("the moment is worded as the owner reads it", () => {
    expect(wordWhen("2026-12-04T09:00", "en")).toContain("09:00");
    expect(wordWhen("2026-12-04", "en")).not.toContain(":");
  });
});

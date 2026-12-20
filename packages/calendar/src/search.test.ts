import { describe, expect, test } from "bun:test";
import { zonedToUtc } from "@mosaic/scheduler";
import type { EventRecord, ExceptionRecord } from "./expand.ts";
import { occurrenceToShow } from "./search.ts";

const Z = "Europe/Moscow";
const at = (local: string): Date => zonedToUtc(local, Z);

const weekly: EventRecord = {
  id: "e1",
  calendarId: "c1",
  title: "Acme sync",
  notes: "",
  location: "",
  allDay: false,
  startLocal: "2025-01-07T10:00",
  endLocal: "2025-01-07T11:00",
  timeZone: Z,
  startsAt: at("2025-01-07T10:00"),
  endsAt: at("2025-01-07T11:00"),
  rrule: "FREQ=WEEKLY",
  busy: true,
  reminders: [],
  ref: null,
};

const renamed: ExceptionRecord = {
  originalLocal: "2025-02-04T10:00",
  kind: "modified",
  title: "Acme retro",
  notes: null,
  location: null,
  startLocal: "2025-02-04T12:00",
  endLocal: "2025-02-04T13:00",
  startsAt: at("2025-02-04T12:00"),
  endsAt: at("2025-02-04T13:00"),
};

const now = at("2026-12-04T12:00");

describe("the occurrence a search hit leads to", () => {
  test("a repeating event is shown at its next occurrence", () => {
    expect(occurrenceToShow(weekly, [], "sync", now)?.key).toBe("e1@2026-12-08T10:00");
  });

  test("an occurrence renamed long ago is found by its own words", () => {
    expect(occurrenceToShow(weekly, [renamed], "RETRO", now)?.key).toBe("e1@2025-02-04T10:00");
  });

  test("a finished series is shown at its last occurrence", () => {
    const over = { ...weekly, rrule: "FREQ=WEEKLY;COUNT=3" };
    expect(occurrenceToShow(over, [], "sync", now)?.key).toBe("e1@2025-01-21T10:00");
  });

  test("a single event far ahead is still found", () => {
    const far = {
      ...weekly,
      rrule: null,
      startsAt: at("2029-03-01T10:00"),
      endsAt: at("2029-03-01T11:00"),
    };
    expect(occurrenceToShow(far, [], "sync", now)?.key).toBe("e1");
  });
});

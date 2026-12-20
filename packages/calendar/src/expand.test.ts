import { describe, expect, test } from "bun:test";
import { zonedToUtc } from "@mosaic/scheduler";
import {
  type EventRecord,
  type ExceptionRecord,
  expandEvent,
  findConflicts,
  findFreeSlots,
  overlaps,
} from "./expand.ts";

const Z = "Europe/Moscow";
const at = (local: string): Date => zonedToUtc(local, Z);

const event = (over: Partial<EventRecord> = {}): EventRecord => ({
  id: "e1",
  calendarId: "c1",
  title: "Standup",
  notes: "",
  location: "",
  allDay: false,
  startLocal: "2026-12-01T10:00",
  endLocal: "2026-12-01T10:30",
  timeZone: Z,
  startsAt: at("2026-12-01T10:00"),
  endsAt: at("2026-12-01T10:30"),
  rrule: null,
  busy: true,
  reminders: [],
  ref: null,
  ...over,
});

const exception = (over: Partial<ExceptionRecord>): ExceptionRecord => ({
  originalLocal: "2026-12-03T10:00",
  kind: "cancelled",
  title: null,
  notes: null,
  location: null,
  startLocal: null,
  endLocal: null,
  startsAt: null,
  endsAt: null,
  ...over,
});

describe("overlaps", () => {
  test("touching spans do not overlap, crossing ones do", () => {
    const a = { startsAt: at("2026-12-01T10:00"), endsAt: at("2026-12-01T11:00") };
    expect(overlaps(a, { startsAt: at("2026-12-01T11:00"), endsAt: at("2026-12-01T12:00") })).toBe(
      false,
    );
    expect(overlaps(a, { startsAt: at("2026-12-01T10:59"), endsAt: at("2026-12-01T12:00") })).toBe(
      true,
    );
    expect(overlaps(a, { startsAt: at("2026-12-01T09:00"), endsAt: at("2026-12-01T10:01") })).toBe(
      true,
    );
  });
});

describe("expandEvent", () => {
  test("a single event shows in a window that touches it, and only there", () => {
    const single = event();
    expect(expandEvent(single, [], at("2026-12-01T00:00"), at("2026-12-02T00:00"))).toHaveLength(1);
    expect(expandEvent(single, [], at("2026-12-02T00:00"), at("2026-12-03T00:00"))).toHaveLength(0);
    // ends exactly where the window starts
    expect(expandEvent(single, [], at("2026-12-01T10:30"), at("2026-12-02T00:00"))).toHaveLength(0);
  });

  test("a daily repeat is unrolled with a cancelled day gone and a moved one in its new place", () => {
    const daily = event({ rrule: "FREQ=DAILY" });
    const items = expandEvent(
      daily,
      [
        exception({ originalLocal: "2026-12-03T10:00" }),
        exception({
          originalLocal: "2026-12-04T10:00",
          kind: "modified",
          title: "Standup (moved)",
          startLocal: "2026-12-04T15:00",
          endLocal: "2026-12-04T15:30",
          startsAt: at("2026-12-04T15:00"),
          endsAt: at("2026-12-04T15:30"),
        }),
      ],
      at("2026-12-02T00:00"),
      at("2026-12-06T00:00"),
    );
    expect(items.map((item) => item.startLocal)).toEqual([
      "2026-12-02T10:00",
      "2026-12-04T15:00",
      "2026-12-05T10:00",
    ]);
    const moved = items[1];
    expect(moved?.title).toBe("Standup (moved)");
    expect(moved?.modified).toBe(true);
    expect(moved?.recurrenceId).toBe("2026-12-04T10:00");
    expect(items[0]?.key).toBe("e1@2026-12-02T10:00");
  });

  test("an occurrence moved out of the window is not shown, one moved into it is", () => {
    const daily = event({ rrule: "FREQ=DAILY", startLocal: "2026-12-01T10:00" });
    const toNextWeek = exception({
      originalLocal: "2026-12-03T10:00",
      kind: "modified",
      startLocal: "2026-12-10T10:00",
      endLocal: "2026-12-10T10:30",
      startsAt: at("2026-12-10T10:00"),
      endsAt: at("2026-12-10T10:30"),
    });
    const first = expandEvent(daily, [toNextWeek], at("2026-12-03T00:00"), at("2026-12-04T00:00"));
    expect(first).toHaveLength(0);
    const second = expandEvent(daily, [toNextWeek], at("2026-12-10T00:00"), at("2026-12-11T00:00"));
    // the day's own occurrence and the one moved here
    expect(second.map((item) => item.startLocal)).toEqual(["2026-12-10T10:00", "2026-12-10T10:00"]);
  });

  test("an overnight occurrence that began before the window still shows in it", () => {
    const night = event({
      rrule: "FREQ=DAILY",
      startLocal: "2026-12-01T22:00",
      endLocal: "2026-12-02T02:00",
      startsAt: at("2026-12-01T22:00"),
      endsAt: at("2026-12-02T02:00"),
    });
    const items = expandEvent(night, [], at("2026-12-03T00:00"), at("2026-12-03T12:00"));
    expect(items.map((item) => item.startLocal)).toEqual(["2026-12-02T22:00"]);
  });

  test("a multi-day all-day event covers every day it spans", () => {
    const trip = event({
      allDay: true,
      startLocal: "2026-12-01T00:00",
      endLocal: "2026-12-04T00:00",
      startsAt: at("2026-12-01T00:00"),
      endsAt: at("2026-12-04T00:00"),
    });
    expect(expandEvent(trip, [], at("2026-12-03T00:00"), at("2026-12-04T00:00"))).toHaveLength(1);
    expect(expandEvent(trip, [], at("2026-12-04T00:00"), at("2026-12-05T00:00"))).toHaveLength(0);
  });

  test("COUNT ends a series", () => {
    const three = event({ rrule: "FREQ=DAILY;COUNT=3" });
    expect(expandEvent(three, [], at("2026-12-01T00:00"), at("2027-01-01T00:00"))).toHaveLength(3);
  });
});

describe("findConflicts", () => {
  test("a free event clashes with nothing, and an event never clashes with itself", () => {
    const busy = expandEvent(event(), [], at("2026-12-01T00:00"), at("2026-12-02T00:00"));
    const free = expandEvent(
      event({ id: "e2", busy: false }),
      [],
      at("2026-12-01T00:00"),
      at("2026-12-02T00:00"),
    );
    const span = { startsAt: at("2026-12-01T10:15"), endsAt: at("2026-12-01T11:00") };
    expect(findConflicts([...busy, ...free], span)).toHaveLength(1);
    expect(findConflicts(busy, span, "e1")).toHaveLength(0);
  });
});

describe("findFreeSlots", () => {
  const search = {
    from: at("2026-12-01T00:00"),
    to: at("2026-12-02T00:00"),
    minutes: 60,
    timeZone: Z,
    dayStart: "09:00",
    dayEnd: "18:00",
    limit: 10,
  };
  const busy = (start: string, end: string) =>
    expandEvent(
      event({ startLocal: start, endLocal: end, startsAt: at(start), endsAt: at(end) }),
      [],
      at("2026-11-30T00:00"),
      at("2026-12-03T00:00"),
    );

  test("gaps between busy events inside the working hours", () => {
    const slots = findFreeSlots(
      [
        ...busy("2026-12-01T10:00", "2026-12-01T12:00"),
        ...busy("2026-12-01T12:30", "2026-12-01T17:30"),
      ],
      search,
    );
    expect(slots.map((slot) => [slot.startsAt.toISOString(), slot.endsAt.toISOString()])).toEqual([
      [at("2026-12-01T09:00").toISOString(), at("2026-12-01T10:00").toISOString()],
    ]);
  });

  test("an empty day is one window, cut at the moment the search starts", () => {
    const slots = findFreeSlots([], { ...search, from: at("2026-12-01T14:00") });
    expect(slots).toHaveLength(1);
    expect(slots[0]?.startsAt.toISOString()).toBe(at("2026-12-01T14:00").toISOString());
    expect(slots[0]?.endsAt.toISOString()).toBe(at("2026-12-01T18:00").toISOString());
  });

  test("windows shorter than asked are not offered, and the limit stops the search", () => {
    const slots = findFreeSlots(busy("2026-12-01T09:30", "2026-12-01T17:30"), search);
    expect(slots).toHaveLength(0);
    const many = findFreeSlots([], { ...search, to: at("2026-12-10T00:00"), limit: 3 });
    expect(many).toHaveLength(3);
  });
});

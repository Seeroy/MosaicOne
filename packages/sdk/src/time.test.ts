import { describe, expect, test } from "bun:test";
import { nextOccurrence, parseRule } from "./recurrence.ts";
import {
  clipLine,
  describeWhen,
  isLocalDateTime,
  isRealDay,
  isTimeZone,
  utcToLocal,
  zonedToUtc,
} from "./time.ts";

describe("days", () => {
  test("a day that is not in the calendar is refused", () => {
    expect(["2026-12-31", "2028-02-29"].every(isRealDay)).toBe(true);
    expect(["2026-02-30", "2026-15-10", "2026-10-40", "31.12.2026"].some(isRealDay)).toBe(false);
  });
});

describe("local time and zones", () => {
  test("Moscow has no daylight saving: ten in the morning is seven UTC all year", () => {
    expect(zonedToUtc("2026-12-03T10:00", "Europe/Moscow").toISOString()).toBe(
      "2026-12-03T07:00:00.000Z",
    );
    expect(zonedToUtc("2026-07-03T10:00", "Europe/Moscow").toISOString()).toBe(
      "2026-07-03T07:00:00.000Z",
    );
  });

  test("New York moves by an hour with the clocks", () => {
    expect(zonedToUtc("2026-01-15T09:00", "America/New_York").toISOString()).toBe(
      "2026-01-15T14:00:00.000Z",
    );
    expect(zonedToUtc("2026-07-15T09:00", "America/New_York").toISOString()).toBe(
      "2026-07-15T13:00:00.000Z",
    );
  });

  test("the hour that does not exist moves forward, the hour that happens twice is the first", () => {
    // 2026-03-08 02:30 does not exist in New York: the clock jumps from 02:00 to 03:00
    expect(zonedToUtc("2026-03-08T02:30", "America/New_York").toISOString()).toBe(
      "2026-03-08T07:30:00.000Z",
    );
    // 2026-11-01 01:30 happens twice; the first is still daylight time (UTC-4)
    expect(zonedToUtc("2026-11-01T01:30", "America/New_York").toISOString()).toBe(
      "2026-11-01T05:30:00.000Z",
    );
  });

  test("utcToLocal is the way back", () => {
    expect(utcToLocal(new Date("2026-12-03T07:00:00Z"), "Europe/Moscow")).toBe("2026-12-03T10:00");
  });

  test("validation of what callers pass", () => {
    expect(isLocalDateTime("2026-02-30T10:00")).toBe(false);
    expect(isLocalDateTime("2026-12-03T24:00")).toBe(false);
    expect(isLocalDateTime("2026-12-03T10:00")).toBe(true);
    expect(isTimeZone("Europe/Moscow")).toBe(true);
    expect(isTimeZone("Mars/Base")).toBe(false);
  });
});

const after = (iso: string) => new Date(iso);

describe("recurrence", () => {
  test("daily keeps the wall time across a clock change", () => {
    // every day at 09:00 New York, counted from 2026-03-07; the clocks jump on 03-08
    const first = nextOccurrence(
      "FREQ=DAILY",
      "2026-03-07T09:00",
      "America/New_York",
      after("2026-03-07T15:00:00Z"),
    );
    expect(first?.toISOString()).toBe("2026-03-08T13:00:00.000Z");
  });

  test("every other week on Monday and Thursday", () => {
    const rule = "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH";
    // start Monday 2026-12-07 10:00 Moscow
    const start = "2026-12-07T10:00";
    const zone = "Europe/Moscow";
    const seen: string[] = [];
    let cursor = new Date("2026-12-01T00:00:00Z");
    for (let i = 0; i < 4; i += 1) {
      const next = nextOccurrence(rule, start, zone, cursor);
      if (!next) break;
      seen.push(utcToLocal(next, zone));
      cursor = next;
    }
    expect(seen).toEqual([
      "2026-12-07T10:00",
      "2026-12-10T10:00",
      "2026-12-21T10:00",
      "2026-12-24T10:00",
    ]);
  });

  test("monthly on the 31st skips the months without one; yearly on Feb 29 waits for a leap year", () => {
    const monthly = nextOccurrence(
      "FREQ=MONTHLY",
      "2026-01-31T08:00",
      "UTC",
      after("2026-01-31T08:00:00Z"),
    );
    expect(monthly?.toISOString()).toBe("2026-03-31T08:00:00.000Z");
    const yearly = nextOccurrence(
      "FREQ=YEARLY",
      "2024-02-29T08:00",
      "UTC",
      after("2024-02-29T08:00:00Z"),
    );
    expect(yearly?.toISOString()).toBe("2028-02-29T08:00:00.000Z");
  });

  test("strictly after: the moment itself does not count", () => {
    const at = after("2026-12-03T07:00:00Z");
    expect(
      nextOccurrence("FREQ=DAILY", "2026-12-03T10:00", "Europe/Moscow", at)?.toISOString(),
    ).toBe("2026-12-04T07:00:00.000Z");
  });

  test("rules the scheduler cannot honour are refused", () => {
    expect(() => parseRule("FREQ=HOURLY")).toThrow();
    expect(() => parseRule("FREQ=DAILY;BYMONTH=3")).toThrow(/not supported/);
    expect(() => parseRule("FREQ=DAILY;BYDAY=MO")).toThrow(/WEEKLY/);
    expect(() => parseRule("FREQ=WEEKLY;INTERVAL=0")).toThrow();
    expect(parseRule("RRULE:FREQ=WEEKLY;BYDAY=FR,MO")).toEqual({
      freq: "WEEKLY",
      interval: 1,
      byDay: [1, 5],
      count: null,
      until: null,
    });
  });
});

describe("words about a moment", () => {
  const now = new Date("2026-12-04T12:00:00Z");

  test("the days around today are named, others are dated", () => {
    expect(describeWhen("2026-12-04T20:00", "Europe/Moscow", "ru", now)).toBe("сегодня 20:00");
    expect(describeWhen("2026-12-05", "Europe/Moscow", "ru", now)).toBe("завтра");
    expect(describeWhen("2026-12-03T09:00", "Europe/Moscow", "en", now)).toBe("yesterday at 09:00");
    expect(describeWhen("2026-12-20", "Europe/Moscow", "ru", now)).toBe("20 декабря");
    expect(describeWhen("2027-01-02", "Europe/Moscow", "en", now)).toBe("2 January 2027");
  });

  test("today is the day of the owner's zone, and an odd value is left alone", () => {
    const late = new Date("2026-12-04T22:30:00Z");
    expect(describeWhen("2026-12-05", "Europe/Moscow", "en", late)).toBe("today");
    expect(describeWhen("soon", "UTC", "en", late)).toBe("soon");
  });

  test("a long line is cut and loses its line breaks", () => {
    expect(clipLine("one\ntwo   three", 40)).toBe("one two three");
    expect(clipLine("abcdefghij", 8)).toBe("abcde...");
  });
});

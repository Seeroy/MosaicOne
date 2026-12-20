import { describe, expect, test } from "bun:test";
import { nextOccurrence, occurrences, occurrencesBetween, parseRule } from "./recurrence.ts";

const Z = "Europe/Moscow";
// a rule without COUNT or UNTIL never ends, so the generator is read only as far as asked
function locals(rule: string, start: string, take: number): string[] {
  const found: string[] = [];
  for (const item of occurrences(rule, start, Z)) {
    if (found.length >= take) break;
    found.push(item.local);
  }
  return found;
}

describe("parseRule", () => {
  test("reads COUNT and UNTIL in the spellings of iCalendar and ISO", () => {
    expect(parseRule("FREQ=DAILY;COUNT=3").count).toBe(3);
    expect(parseRule("FREQ=DAILY;UNTIL=20261231").until).toBe("2026-12-31T23:59");
    expect(parseRule("RRULE:FREQ=DAILY;UNTIL=20261231T180000Z").until).toBe("2026-12-31T18:00");
    expect(parseRule("FREQ=DAILY;UNTIL=2026-12-31").until).toBe("2026-12-31T23:59");
  });

  test("refuses COUNT together with UNTIL, a wild COUNT and parts it cannot honour", () => {
    expect(() => parseRule("FREQ=DAILY;COUNT=2;UNTIL=20261231")).toThrow();
    expect(() => parseRule("FREQ=DAILY;COUNT=0")).toThrow();
    expect(() => parseRule("FREQ=DAILY;COUNT=999999")).toThrow();
    expect(() => parseRule("FREQ=DAILY;BYMONTH=1")).toThrow();
    expect(() => parseRule("FREQ=DAILY;UNTIL=tomorrow")).toThrow();
  });
});

describe("occurrences", () => {
  test("COUNT stops the series, and the days that are excluded still count", () => {
    expect(locals("FREQ=DAILY;COUNT=3", "2026-12-03T10:00", 10)).toEqual([
      "2026-12-03T10:00",
      "2026-12-04T10:00",
      "2026-12-05T10:00",
    ]);
    const skipped = nextOccurrence(
      "FREQ=DAILY;COUNT=3",
      "2026-12-03T10:00",
      Z,
      new Date("2026-12-03T07:30:00Z"),
      ["2026-12-04T10:00"],
    );
    expect(skipped?.toISOString()).toBe("2026-12-05T07:00:00.000Z");
    expect(
      nextOccurrence("FREQ=DAILY;COUNT=3", "2026-12-03T10:00", Z, new Date("2026-12-05T08:00:00Z")),
    ).toBeNull();
  });

  test("UNTIL ends the series after its last day, bare dates covering the whole day", () => {
    expect(locals("FREQ=DAILY;UNTIL=20261205", "2026-12-03T10:00", 10)).toHaveLength(3);
    expect(locals("FREQ=DAILY;UNTIL=20261205T095900", "2026-12-03T10:00", 10)).toHaveLength(2);
  });

  test("weekly BYDAY with an interval counts weeks from the Monday of the start week", () => {
    // Thursday 2026-12-03, every second week on Monday and Thursday
    expect(locals("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH", "2026-12-03T10:00", 4)).toEqual([
      "2026-12-03T10:00",
      "2026-12-14T10:00",
      "2026-12-17T10:00",
      "2026-12-28T10:00",
    ]);
  });

  test("a month without the day is skipped, as RRULE does", () => {
    expect(locals("FREQ=MONTHLY;COUNT=3", "2026-01-31T09:00", 5)).toEqual([
      "2026-01-31T09:00",
      "2026-03-31T09:00",
      "2026-05-31T09:00",
    ]);
  });

  test("the wall time holds across a clock change", () => {
    // Berlin leaves summer time on 2026-10-25: 10:00 is 08:00Z before it and 09:00Z after it
    const found = [...occurrences("FREQ=DAILY;COUNT=3", "2026-10-24T10:00", "Europe/Berlin")];
    expect(found.map((item) => item.instant.toISOString())).toEqual([
      "2026-10-24T08:00:00.000Z",
      "2026-10-25T09:00:00.000Z",
      "2026-10-26T09:00:00.000Z",
    ]);
  });
});

describe("occurrencesBetween", () => {
  test("takes the occurrences that start in the window and leaves the excluded ones out", () => {
    const found = occurrencesBetween(
      "FREQ=DAILY",
      "2026-12-01T10:00",
      Z,
      new Date("2026-12-03T00:00:00Z"),
      new Date("2026-12-06T00:00:00Z"),
      ["2026-12-04T10:00"],
    );
    expect(found.map((item) => item.local)).toEqual(["2026-12-03T10:00", "2026-12-05T10:00"]);
  });

  test("the limit keeps a rule of every day from filling memory", () => {
    const found = occurrencesBetween(
      "FREQ=DAILY",
      "2026-12-01T10:00",
      Z,
      new Date("2026-12-01T00:00:00Z"),
      new Date("2030-01-01T00:00:00Z"),
      [],
      5,
    );
    expect(found).toHaveLength(5);
  });
});

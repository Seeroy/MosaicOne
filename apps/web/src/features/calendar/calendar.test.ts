import { describe, expect, test } from "bun:test";
import type { CalendarOccurrence } from "@mosaic/api-client";
import {
  addDays,
  addMonths,
  columnsOf,
  fetchRange,
  isoWeek,
  monthGrid,
  periodTitle,
  shiftPeriod,
  startOfWeek,
  todayIn,
  wallOf,
} from "./calendar-dates";
import { itemsOn, layoutColumns, segmentsOn, toGridItem } from "./calendar-items";

const occurrence = (over: Partial<CalendarOccurrence>): CalendarOccurrence => ({
  key: "e1",
  eventId: "e1",
  calendarId: "c1",
  title: "Standup",
  notes: "",
  location: "",
  allDay: false,
  start: "2026-12-03T10:00",
  end: "2026-12-03T11:00",
  timeZone: "Europe/Moscow",
  startsAt: new Date("2026-12-03T07:00:00Z"),
  endsAt: new Date("2026-12-03T08:00:00Z"),
  recurring: false,
  recurrenceId: null,
  modified: false,
  busy: true,
  reminders: [],
  ref: null,
  ...over,
});

describe("dates", () => {
  test("weeks start where the owner says", () => {
    // 2026-12-03 is a Thursday
    expect(startOfWeek("2026-12-03", 1)).toBe("2026-11-30");
    expect(startOfWeek("2026-12-03", 0)).toBe("2026-11-29");
    expect(startOfWeek("2026-12-03", 6)).toBe("2026-11-28");
    expect(startOfWeek("2026-11-30", 1)).toBe("2026-11-30");
  });

  test("month steps keep the day, or the last day of a shorter month", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  test("the week number is the ISO one", () => {
    expect(isoWeek("2026-12-03")).toBe(49);
    expect(isoWeek("2027-01-01")).toBe(53);
    expect(isoWeek("2026-01-01")).toBe(1);
  });

  test("the wall clock of an instant is read in the owner's zone, not the browser's", () => {
    const instant = new Date("2026-12-03T22:30:00Z");
    expect(wallOf(instant, "Europe/Moscow")).toBe("2026-12-04T01:30");
    expect(wallOf(instant, "America/New_York")).toBe("2026-12-03T17:30");
    expect(todayIn("Asia/Tokyo", instant)).toBe("2026-12-04");
  });

  test("each view asks for the days it shows and steps by its own period", () => {
    const settings = { weekStart: 1, showWeekends: false } as const;
    expect(columnsOf("week", "2026-12-03", settings)).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
    ]);
    // hiding weekends changes the columns, not what is fetched
    expect(fetchRange("week", "2026-12-03", settings)).toEqual({
      from: "2026-11-30",
      to: "2026-12-06",
    });
    expect(fetchRange("threeDays", "2026-12-03", settings)).toEqual({
      from: "2026-12-03",
      to: "2026-12-05",
    });
    expect(fetchRange("month", "2026-12-03", settings)).toEqual({
      from: "2026-11-30",
      to: "2027-01-10",
    });
    expect(monthGrid("2026-12-03", settings)).toHaveLength(6);
    expect(shiftPeriod("week", "2026-12-03", 1)).toBe("2026-12-10");
    expect(shiftPeriod("month", "2026-12-31", 1)).toBe("2027-01-31");
    expect(shiftPeriod("day", "2026-12-01", -1)).toBe("2026-11-30");
  });

  test("the title of a period names the days it covers", () => {
    const settings = { weekStart: 1, showWeekends: true } as const;
    expect(periodTitle("week", "2026-12-03", "ru", settings)).toBe("30 ноября – 6 декабря 2026");
    expect(periodTitle("week", "2026-12-08", "ru", settings)).toBe("7–13 декабря 2026");
    expect(periodTitle("month", "2026-12-03", "ru", settings)).toBe("Декабрь 2026");
  });
});

describe("items on the grid", () => {
  test("an all-day event covers each of its days and no more", () => {
    const trip = toGridItem(
      occurrence({ key: "t", allDay: true, start: "2026-12-03", end: "2026-12-05" }),
      "Europe/Moscow",
    );
    expect(itemsOn([trip], "2026-12-03")).toHaveLength(1);
    expect(itemsOn([trip], "2026-12-05")).toHaveLength(1);
    expect(itemsOn([trip], "2026-12-06")).toHaveLength(0);
    expect(segmentsOn([trip], "2026-12-04")).toHaveLength(0);
  });

  test("an overnight event is cut at midnight on each day it touches", () => {
    const night = toGridItem(
      occurrence({
        key: "n",
        startsAt: new Date("2026-12-03T19:00:00Z"),
        endsAt: new Date("2026-12-03T23:00:00Z"),
      }),
      "Europe/Moscow",
    );
    // 22:00 to 02:00 in Moscow
    expect(segmentsOn([night], "2026-12-03").map((s) => [s.startMin, s.endMin])).toEqual([
      [1320, 1440],
    ]);
    expect(segmentsOn([night], "2026-12-04").map((s) => [s.startMin, s.endMin])).toEqual([
      [0, 120],
    ]);
  });
});

const seg = (key: string, startMin: number, endMin: number) => ({
  item: toGridItem(occurrence({ key }), "Europe/Moscow"),
  startMin,
  endMin,
});

describe("layoutColumns", () => {
  test("events that do not overlap stay in one full-width column each", () => {
    const { placed } = layoutColumns([seg("a", 60, 120), seg("b", 120, 180)]);
    expect(placed.map((p) => [p.column, p.columns])).toEqual([
      [0, 1],
      [0, 1],
    ]);
  });

  test("overlapping events share the width, and a freed column is reused", () => {
    const { placed } = layoutColumns([seg("a", 60, 180), seg("b", 90, 120), seg("c", 130, 170)]);
    const byKey = new Map(placed.map((p) => [p.segment.item.key, p]));
    expect(byKey.get("a")).toMatchObject({ column: 0, columns: 2 });
    expect(byKey.get("b")).toMatchObject({ column: 1, columns: 2 });
    // b ends by 130, so c takes its column
    expect(byKey.get("c")).toMatchObject({ column: 1, columns: 2 });
  });

  test("past three columns the rest is counted, not drawn", () => {
    const { placed, overflow } = layoutColumns([
      seg("a", 60, 180),
      seg("b", 60, 180),
      seg("c", 60, 180),
      seg("d", 70, 180),
      seg("e", 80, 180),
    ]);
    expect(placed).toHaveLength(3);
    expect(placed.every((p) => p.columns === 3)).toBe(true);
    expect(overflow).toEqual([{ startMin: 70, count: 2 }]);
  });
});

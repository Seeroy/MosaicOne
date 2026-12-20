import { describe, expect, test } from "bun:test";
import type { CalendarLayer, CalendarLayerItem } from "@mosaic/api-client";
import {
  densityOf,
  fetchRange,
  monthsOfYear,
  periodTitle,
  shiftPeriod,
  shiftZone,
} from "./calendar-dates";
import { canMove, canResize, isDone, itemsOn, segmentsOn, toLayerGridItem } from "./calendar-items";
import { overdueOn } from "./today";

const layer: CalendarLayer = {
  key: "acme.due",
  module: "acme",
  moduleName: { ru: "Acme", en: "Acme" },
  title: "Due",
  color: "sky",
  movable: true,
  resizable: false,
  completable: false,
  hatched: false,
};

const item = (over: Partial<CalendarLayerItem>): CalendarLayerItem => ({
  layer: "acme.due",
  id: "1",
  title: "Pay rent",
  start: "2026-12-03T10:00",
  end: "2026-12-03T10:00",
  allDay: false,
  ...over,
});

describe("the year view", () => {
  const settings = { weekStart: 1, showWeekends: true } as const;

  test("covers the whole year and steps by one", () => {
    expect(fetchRange("year", "2028-05-10", settings)).toEqual({
      from: "2028-01-01",
      to: "2028-12-31",
    });
    expect(shiftPeriod("year", "2028-02-29", 1)).toBe("2029-02-28");
    expect(periodTitle("year", "2028-05-10", "ru", settings)).toBe("2028");
    expect(monthsOfYear("2028-05-10")).toHaveLength(12);
  });

  test("a busier day is tinted stronger, from 10 to 60 percent", () => {
    expect(densityOf(0, 5)).toBe(0);
    expect(densityOf(1, 5)).toBe(10);
    expect(densityOf(5, 5)).toBe(60);
    expect(densityOf(9, 5)).toBe(60);
    expect(densityOf(1, 1)).toBe(25);
  });
});

describe("the second time zone", () => {
  test("follows the offset of that day, summer time included", () => {
    expect(shiftZone("2026-07-01T12:00", "Europe/Moscow", "Europe/London")).toBe(
      "2026-07-01T10:00",
    );
    expect(shiftZone("2026-12-01T12:00", "Europe/Moscow", "Europe/London")).toBe(
      "2026-12-01T09:00",
    );
    expect(shiftZone("2026-12-01T01:00", "Europe/Moscow", "Asia/Kolkata")).toBe("2026-12-01T03:30");
  });
});

const of = (id: string, start: string, done?: boolean) =>
  toLayerGridItem(item({ id, start, end: start, ...(done !== undefined && { done }) }), layer);

describe("items of a layer", () => {
  test("a moment without a length takes half an hour on the grid", () => {
    const found = toLayerGridItem(item({}), layer);
    expect(segmentsOn([found], "2026-12-03").map((s) => [s.startMin, s.endMin])).toEqual([
      [600, 630],
    ]);
    expect(canMove(found)).toBe(true);
    expect(canResize(found)).toBe(false);
    expect(isDone(found)).toBe(false);
  });

  test("an all-day item covers its days, the last one included", () => {
    const found = toLayerGridItem(
      item({ allDay: true, start: "2026-12-03", end: "2026-12-04" }),
      layer,
    );
    expect(itemsOn([found], "2026-12-04")).toHaveLength(1);
    expect(itemsOn([found], "2026-12-05")).toHaveLength(0);
  });

  test("overdue is what can be done, is not, and ended before today", () => {
    const items = [
      of("late", "2026-12-01T09:00", false),
      of("older", "2026-11-20T09:00", false),
      of("finished", "2026-12-01T09:00", true),
      of("happening", "2026-12-01T09:00"),
      of("today", "2026-12-03T09:00", false),
    ];
    expect(overdueOn(items, "2026-12-03").map((found) => found.key.split(":")[1])).toEqual([
      "older",
      "late",
    ]);
  });
});

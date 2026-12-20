import { describe, expect, test } from "bun:test";
import type { CalendarLayer } from "@mosaic/api-client";
import { type GridItem, toLayerGridItem } from "@/features/calendar/calendar-items";
import { goalsOf, messageOf, moveWidget, ribbonOf } from "./home-model";

const layer: CalendarLayer = {
  key: "acme.due",
  module: "acme",
  moduleName: { ru: "Acme", en: "Acme" },
  title: "Due",
  color: "sky",
  movable: true,
  resizable: true,
  completable: false,
  hatched: false,
};

const item = (id: string, start: string, end: string, done?: boolean): GridItem =>
  toLayerGridItem(
    {
      layer: "acme.due",
      id,
      title: id,
      start: `2026-12-03T${start}`,
      end: `2026-12-03T${end}`,
      allDay: false,
      ...(done !== undefined && { done }),
    },
    layer,
  );

describe("the ribbon of the day", () => {
  test("pills sit on half hours between 8 and 20, on three lanes", () => {
    const { pills, hidden } = ribbonOf(
      [
        item("early", "07:00", "08:30"),
        item("a", "10:00", "11:00"),
        item("b", "10:00", "10:45"),
        item("c", "10:15", "10:30"),
        item("d", "10:20", "10:40"),
        item("night", "21:00", "22:00"),
      ],
      "2026-12-03",
    );
    expect(pills.map((p) => [p.item.title, p.column, p.span, p.lane])).toEqual([
      ["early", 0, 1, 0],
      ["a", 4, 2, 0],
      ["b", 4, 2, 1],
      ["c", 4, 4, 2],
    ]);
    expect(hidden).toBe(1);
  });

  test("a moment is widened to be readable, as far as the next pill of its lane", () => {
    const { pills } = ribbonOf(
      [
        item("call", "12:00", "12:30"),
        item("parcel", "12:30", "13:00"),
        item("late", "19:30", "20:00"),
      ],
      "2026-12-03",
    );
    expect(pills.map((p) => [p.item.title, p.column, p.span, p.lane])).toEqual([
      ["call", 8, 4, 0],
      ["parcel", 9, 4, 1],
      ["late", 23, 1, 0],
    ]);
  });
});

describe("goals and the message of the day", () => {
  const today = [item("done", "09:00", "09:30", true), item("open", "15:00", "15:30", false)];

  test("goals are what can be done today and the drafts", () => {
    expect(goalsOf([...today, item("meeting", "12:00", "13:00")], 1)).toEqual({
      done: 1,
      total: 3,
    });
  });

  test("the message follows the state of the day", () => {
    const now = "2026-12-03T10:00";
    const late = item("late", "08:00", "08:30", false);
    expect(messageOf({ overdue: [late], today: [], goals: { done: 0, total: 2 }, now }).kind).toBe(
      "overdue",
    );
    expect(messageOf({ overdue: [], today, goals: { done: 1, total: 2 }, now })).toEqual({
      kind: "progress",
      left: 1,
    });
    expect(messageOf({ overdue: [], today, goals: { done: 2, total: 2 }, now }).kind).toBe(
      "closed",
    );
    expect(messageOf({ overdue: [], today, goals: { done: 0, total: 1 }, now }).kind).toBe("next");
    expect(messageOf({ overdue: [], today: [], goals: { done: 0, total: 0 }, now }).kind).toBe(
      "free",
    );
  });
});

test("widgets move by one place and stop at the ends", () => {
  expect(moveWidget(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
  expect(moveWidget(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
  expect(moveWidget(["a", "b", "c"], "c", 1)).toEqual(["a", "b", "c"]);
});

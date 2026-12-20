import { describe, expect, test } from "bun:test";
import { capacityOf, type DayShape, layDay, layWeek } from "./planner.ts";

const at = (hour: number, minute = 0): number => hour * 60 + minute;
const day: DayShape = {
  window: { start: at(10), end: at(19) },
  lunch: { start: at(13), end: at(14) },
  busy: [{ start: at(11), end: at(12) }],
  buffer: 10,
  load: 100,
};

describe("the layout of a day", () => {
  test("fills the gaps around events and lunch, keeping the buffer", () => {
    const layout = layDay(day, [
      { id: "a", minutes: 45 },
      { id: "b", minutes: 60 },
      { id: "c", minutes: 30 },
    ]);
    expect(layout.blocks).toEqual([
      { id: "a", start: at(10), minutes: 45 },
      { id: "c", start: at(12, 10), minutes: 30 },
      { id: "b", start: at(14), minutes: 60 },
    ]);
    expect(layout.unplaced).toEqual([]);
  });

  test("plans nothing before the given moment", () => {
    expect(layDay(day, [{ id: "a", minutes: 30 }], at(15, 2)).blocks).toEqual([
      { id: "a", start: at(15, 5), minutes: 30 },
    ]);
  });

  test("keeps the day under the load limit and says why a task is left out", () => {
    const half = { ...day, load: 50 };
    // 10:00-10:50, 12:10-13:00 and 14:00-19:00 are free: 400 minutes
    expect(capacityOf(half)).toBe(200);
    const layout = layDay(half, [
      { id: "long", minutes: 150 },
      { id: "more", minutes: 90 },
      { id: "short", minutes: 40 },
    ]);
    expect(layout.blocks.map((block) => block.id)).toEqual(["short", "long"]);
    expect(layout.unplaced).toEqual([{ id: "more", minutes: 90, reason: "over_load" }]);
    expect(layDay(day, [{ id: "huge", minutes: 320 }]).unplaced[0]?.reason).toBe("no_room");
    expect(layDay({ ...day, window: null }, [{ id: "a", minutes: 5 }]).unplaced[0]?.reason).toBe(
      "day_off",
    );
  });
});

describe("the layout of a week", () => {
  const days = [
    { date: "2030-03-04", capacity: 120 },
    { date: "2030-03-05", capacity: 120 },
    { date: "2030-03-06", capacity: 0 },
    { date: "2030-03-07", capacity: 120 },
  ];

  test("takes the due day, then an earlier one, then a later one", () => {
    const layout = layWeek(
      days,
      [
        { id: "overdue", dueOn: "2030-03-01", minutes: 60 },
        { id: "tue", dueOn: "2030-03-05", minutes: 120 },
        { id: "wed", dueOn: "2030-03-06", minutes: 60 },
        { id: "late", dueOn: "2030-03-05", minutes: 120 },
        { id: "never", dueOn: "2030-03-05", minutes: 200 },
      ],
      5,
    );
    expect(layout.days.map((each) => each.ids)).toEqual([
      ["overdue", "wed"],
      ["tue"],
      [],
      ["late"],
    ]);
    expect(layout.unplaced).toEqual(["never"]);
  });

  test("no day takes more tasks than the norm", () => {
    const tasks = ["a", "b", "c"].map((id) => ({ id, dueOn: "2030-03-04", minutes: 10 }));
    expect(layWeek(days, tasks, 2).days.map((each) => each.ids)).toEqual([
      ["a", "b"],
      ["c"],
      [],
      [],
    ]);
  });
});

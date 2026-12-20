import { describe, expect, test } from "bun:test";
import { type GoalCandidate, pickGoals } from "./goals.ts";

const task = (id: string, priority = 0, dueOn = "2030-03-04"): GoalCandidate => ({
  id,
  priority,
  dueOn,
  createdAt: new Date("2030-01-01T00:00:00Z"),
});
const ids = (goals: ReturnType<typeof pickGoals>): string[] => goals.map((goal) => goal.task.id);

describe("the goals of a day", () => {
  const pool = [
    task("a"),
    task("b", 3),
    task("c", 0, "2030-03-01"),
    task("d", 1),
    task("e"),
    task("f"),
  ];

  test("are the five most pressing: priority, then the due day", () => {
    expect(ids(pickGoals(pool, []))).toEqual(["b", "d", "c", "a", "e"]);
  });

  test("pinned ones come first in the order of pinning, removed ones stay out", () => {
    const goals = pickGoals(pool, [
      { taskId: "f", state: "pinned" },
      { taskId: "b", state: "removed" },
      { taskId: "a", state: "pinned" },
      { taskId: "gone", state: "pinned" },
    ]);
    expect(ids(goals)).toEqual(["f", "a", "d", "c", "e"]);
    expect(goals.map((goal) => goal.pinned)).toEqual([true, true, false, false, false]);
  });
});

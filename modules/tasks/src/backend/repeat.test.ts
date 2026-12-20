import { describe, expect, test } from "bun:test";
import { describeRule } from "@mosaic/sdk";
import { isRule, nextDue } from "./repeat.ts";

describe("the next due day of a repeating task", () => {
  test("follows the rule from the day the task was due", () => {
    expect(nextDue("FREQ=DAILY", "2030-03-04", "2030-03-04", "2030-03-04")).toBe("2030-03-05");
    expect(nextDue("FREQ=WEEKLY;BYDAY=MO,TH", "2030-03-04", "2030-03-04", "2030-03-04")).toBe(
      "2030-03-07",
    );
    expect(nextDue("FREQ=MONTHLY", "2030-01-31", "2030-01-31", "2030-01-31")).toBe("2030-03-31");
  });

  test("skips the days slept through and comes back for today", () => {
    expect(nextDue("FREQ=DAILY", "2030-03-01", "2030-03-01", "2030-03-10")).toBe("2030-03-10");
  });

  test("closed ahead of time, it goes on after its own day", () => {
    expect(nextDue("FREQ=WEEKLY", "2030-03-04", "2030-03-11", "2030-03-05")).toBe("2030-03-18");
  });

  test("keeps the step of the series", () => {
    expect(nextDue("FREQ=WEEKLY;INTERVAL=2", "2030-03-04", "2030-03-05", "2030-03-05")).toBe(
      "2030-03-18",
    );
  });

  test("ends with COUNT and UNTIL", () => {
    expect(nextDue("FREQ=DAILY;COUNT=2", "2030-03-01", "2030-03-02", "2030-03-02")).toBeNull();
    expect(
      nextDue("FREQ=DAILY;UNTIL=20300302", "2030-03-01", "2030-03-02", "2030-03-02"),
    ).toBeNull();
  });
});

describe("a rule in words", () => {
  test("says the step and the weekdays", () => {
    expect(describeRule("FREQ=DAILY", "ru")).toBe("каждый день");
    expect(describeRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=TH,MO", "en")).toBe(
      "every 2 weeks on Mon, Thu",
    );
    expect(describeRule("FREQ=DAILY;INTERVAL=5", "ru")).toBe("каждые 5 дней");
    expect(describeRule("FREQ=WEEKLY;INTERVAL=21", "ru")).toBe("каждую 21 неделю");
  });

  test("only what the scheduler honours is a rule", () => {
    expect(isRule("RRULE:FREQ=YEARLY")).toBe(true);
    expect(isRule("every day")).toBe(false);
    expect(isRule("FREQ=MONTHLY;BYMONTHDAY=1")).toBe(false);
  });
});

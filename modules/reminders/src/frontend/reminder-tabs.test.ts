import { describe, expect, test } from "bun:test";
import { shownIn } from "./reminder-tabs.ts";
import type { Reminder } from "./reminders-api.ts";

const reminder = (id: string, over: Partial<Reminder>): Reminder => ({
  id,
  text: id,
  at: "2026-12-01T10:00",
  timeZone: "UTC",
  repeats: false,
  fireAt: null,
  past: false,
  lastFiredAt: null,
  done: false,
  snoozedUntil: null,
  link: null,
  automatic: false,
  ...over,
});

const all = [
  reminder("call", { fireAt: "2026-12-08T10:00:00Z" }),
  reminder("insurance", { automatic: true, fireAt: "2027-07-05T10:00:00Z" }),
  reminder("oil", { automatic: true, past: true, lastFiredAt: "2026-12-01T10:00:00Z" }),
];
const ids = (tab: "upcoming" | "past" | "modules") => shownIn(tab, all).map((item) => item.id);

describe("the tabs of reminders", () => {
  test("keep what modules made out of the own lists", () => {
    expect(ids("upcoming")).toEqual(["call"]);
    expect(ids("past")).toEqual([]);
  });

  test("put what a module's reminder waits on before what is ahead", () => {
    expect(ids("modules")).toEqual(["oil", "insurance"]);
  });
});

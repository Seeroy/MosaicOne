import { describe, expect, test } from "bun:test";
import { dailyCap, isSilent, mayAskAgain, mayTalkToday, type Past } from "./asks/policy.ts";
import { readSorted } from "./asks/sorting.ts";
import { dayOfChoice, fillInputs, fillTemplate, readAnswer } from "./asks/template.ts";
import type { AskStatus, IntakeInfo } from "./asks/types.ts";

const NOW = new Date("2026-12-04T12:00:00Z");
const ZONE = "Europe/Moscow";
const past = (status: AskStatus, daysAgo: number, expired = true): Past => ({
  status,
  createdAt: new Date(NOW.getTime() - daysAgo * 86_400_000),
  expiresAt: new Date(NOW.getTime() + (expired ? -1000 : 3_600_000)),
});

describe("when a question may be asked", () => {
  test("refusals and silence keep the same question away twice as long each time", () => {
    expect(mayAskAgain([], NOW)).toBe(true);
    expect(mayAskAgain([past("declined", 0.5)], NOW)).toBe(false);
    expect(mayAskAgain([past("declined", 1)], NOW)).toBe(true);
    expect(mayAskAgain([past("open", 1), past("declined", 3)], NOW)).toBe(false);
    expect(mayAskAgain([past("expired", 2), past("declined", 3)], NOW)).toBe(true);
    expect(mayAskAgain([past("done", 0.1), past("declined", 3)], NOW)).toBe(true);
    // one that still waits is not asked twice
    expect(mayAskAgain([past("open", 5, false)], NOW)).toBe(false);
  });

  test("the cap of the day shrinks and never disappears by itself", () => {
    const refused = Array.from({ length: 9 }, (_, index) => past("declined", index));
    expect(dailyCap(3, [], NOW)).toBe(3);
    expect(dailyCap(3, refused.slice(0, 3), NOW)).toBe(2);
    expect(dailyCap(3, refused, NOW)).toBe(1);
    expect(dailyCap(0, [], NOW)).toBe(0);
  });

  test("the evening talk counts days of the owner and backs off", () => {
    expect(mayTalkToday([past("done", 0)], NOW, ZONE)).toBe(false);
    expect(mayTalkToday([past("done", 1)], NOW, ZONE)).toBe(true);
    const silent = [past("open", 1), past("expired", 2)];
    expect(mayTalkToday(silent, NOW, ZONE)).toBe(false);
  });

  test("quiet hours over midnight, focus and holds are silence", () => {
    const quiet = { quietEnabled: true, quietFrom: "22:00", quietTo: "08:00", focusUntil: null };
    expect(isSilent(quiet, false, ZONE, new Date("2026-12-04T20:00:00Z"))).toBe(true);
    expect(isSilent(quiet, false, ZONE, NOW)).toBe(false);
    expect(isSilent(null, true, ZONE, NOW)).toBe(true);
    expect(
      isSilent({ ...quiet, focusUntil: new Date("2026-12-04T13:00:00Z") }, false, ZONE, NOW),
    ).toBe(true);
  });
});

describe("what is filled from a record and read from an answer", () => {
  test("a template with a missing value gives nothing", () => {
    expect(fillTemplate("Buy {title}", { title: "paint" })).toBe("Buy paint");
    expect(fillTemplate("{dueOn}T10:00", { dueOn: null })).toBeNull();
    expect(fillInputs({ text: "{title}", at: "{dueOn}T10:00" }, { title: "paint" })).toEqual({
      text: "paint",
    });
  });

  test("ready choices and typed answers become values", () => {
    expect(dayOfChoice("$tomorrow", ZONE, NOW)).toBe("2026-12-05");
    expect(readAnswer("date", "завтра", ZONE, NOW)).toBe("2026-12-05");
    expect(readAnswer("number", "1 200,5", ZONE, NOW)).toBe(1200.5);
    expect(readAnswer("number", "a lot", ZONE, NOW)).toBeNull();
  });

  test("only offered intakes and their inputs survive the answer of a model", () => {
    const intake: IntakeInfo = {
      slug: "tasks",
      moduleId: "mosaic.tasks",
      name: { ru: "Задачи", en: "Tasks" },
      intake: {
        id: "task",
        tool: "tasks.create",
        title: { ru: "Задача", en: "Task" },
        about: "To do",
        fields: ["title"],
      },
      tool: {
        name: "tasks.create",
        kind: "write",
        reversible: true,
        inputSchema: { type: "object", properties: { title: { type: "string" } } },
      },
    };
    const answer = `Here: {"items":[
      {"intake":"tasks.task","input":{"title":"Call Acme","userId":"x"}},
      {"intake":"finance.expense","input":{"sum":1}}]}`;
    expect(readSorted(answer, [intake])).toMatchObject([
      { key: "1", slug: "tasks", intake: "task", values: { title: "Call Acme" } },
    ]);
    expect(readSorted("no idea", [intake])).toEqual([]);
  });
});

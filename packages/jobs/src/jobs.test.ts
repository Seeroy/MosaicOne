import { describe, expect, test } from "bun:test";
import { parseSuite, runSuite } from "@mosaic/agent/evals";
import { scriptedGateway } from "@mosaic/agent/testing";
import { renderRich, renderText, UiNodeSchema } from "@mosaic/renderer";
import { digestNode } from "./digest.ts";
import { jobEvalRun } from "./eval.ts";
import { buildJobPrompt } from "./prompt.ts";
import { JobFieldsSchema, JobPatchSchema } from "./schemas.ts";
import { normalizeItemKey } from "./seen.ts";
import type { JobRow } from "./service.ts";
import { describeChanges, describeSchedule } from "./cards.ts";

describe("normalizeItemKey", () => {
  test("the same page under tracking, www, a slash or an anchor is one item", () => {
    const keys = [
      "https://habr.test/a",
      "https://www.habr.test/a/",
      "https://habr.test/a?utm_source=feed&utm_medium=x",
      "https://habr.test/a#comments",
    ].map(normalizeItemKey);
    expect(new Set(keys).size).toBe(1);
  });

  test("a query that matters is kept, and a plain id is only trimmed and lowercased", () => {
    expect(normalizeItemKey("https://habr.test/read?id=7&utm_campaign=z")).toBe(
      "https://habr.test/read?id=7",
    );
    expect(normalizeItemKey("  Release-V1.2  ")).toBe("release-v1.2");
  });
});

describe("describeSchedule", () => {
  test("says a rule in words in both languages", () => {
    expect(describeSchedule({ rrule: "FREQ=DAILY", time: "09:00", skipHolidays: true }, "ru")).toBe(
      "каждый день в 09:00",
    );
    expect(
      describeSchedule({ rrule: "FREQ=DAILY;INTERVAL=2", time: "09:00", skipHolidays: true }, "en"),
    ).toBe("every 2 days at 09:00");
    expect(
      describeSchedule(
        { rrule: "FREQ=WEEKLY;BYDAY=MO,FR", time: "10:00", skipHolidays: true },
        "en",
      ),
    ).toBe("every week: Monday, Friday at 10:00");
  });

  test("a rule it cannot read is shown as it is", () => {
    expect(
      describeSchedule({ rrule: "FREQ=HOURLY", time: "10:00", skipHolidays: true }, "en"),
    ).toBe("FREQ=HOURLY 10:00");
  });
});

describe("describeChanges", () => {
  const job = {
    title: "Links",
    instruction: "Find links",
    adjustments: "",
    rrule: "FREQ=DAILY",
    time: "09:00",
    timeZone: "Europe/Moscow",
    modelRole: "chat",
    sources: [],
    delivery: "main",
    format: "auto",
    skipHolidays: true,
    runBudgetRub: null,
    monthBudgetRub: null,
    status: "active",
  } as const;
  // only the fields the card reads
  const row = (): JobRow => ({
    ...job,
    sources: [],
    id: "j",
    userId: "u",
    chatId: null,
    pauseReason: null,
    pausedUntil: null,
    consecutiveFailures: 0,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  });

  test("shows only what really changes, as was and will be", () => {
    expect(describeChanges(row(), { time: "08:30", paused: true, delivery: "main" }, "en")).toEqual(
      [
        {
          label: "Schedule",
          value: "every day at 08:30 (Europe/Moscow) (was: every day at 09:00 (Europe/Moscow))",
        },
        { label: "State", value: "paused (was: on)" },
      ],
    );
    expect(describeChanges(row(), { time: "09:00", paused: false }, "ru")).toEqual([]);
    expect(describeChanges(row(), { pausedUntil: "2030-03-04" }, "ru")).toEqual([
      { label: "Состояние", value: "на паузе до 2030-03-04 (было: включено)" },
    ]);
  });
});

describe("the schemas", () => {
  test("a new job gets a budget by default, null means no limit", () => {
    const fields = JobFieldsSchema.parse({
      title: "t",
      instruction: "do it",
      rrule: "FREQ=DAILY",
      time: "09:00",
    });
    expect(fields).toMatchObject({ runBudgetRub: 20, monthBudgetRub: 500 });
    expect(JobFieldsSchema.parse({ ...fields, runBudgetRub: null }).runBudgetRub).toBeNull();
    expect(JobFieldsSchema.safeParse({ ...fields, runBudgetRub: -1 }).success).toBe(false);
  });

  test("a patch carries only what changes, and keeps a budget set to null as null", () => {
    expect(JobPatchSchema.parse({ monthBudgetRub: null })).toEqual({ monthBudgetRub: null });
    expect(JobPatchSchema.safeParse({ time: "9am" }).success).toBe(false);
  });
});

describe("buildJobPrompt", () => {
  const base = { title: "Digest", instruction: "Find news", adjustments: "", language: "ru" };

  test("carries the task, the read-only rules and the way to say there is nothing new", () => {
    const text = buildJobPrompt(base);
    expect(text).toContain("Find news");
    expect(text).toContain("job_seen_check");
    expect(text).toContain("[NO_UPDATE]");
    expect(text).toContain("Russian");
    expect(text).not.toContain("earlier results");
  });

  test("names the sources and asks for the shape the owner chose", () => {
    const named = buildJobPrompt({ ...base, sources: ["habr.com/ru/feed"], format: "digest" });
    expect(named).toContain("- habr.com/ru/feed");
    expect(named).toContain("wants a digest");
    expect(buildJobPrompt({ ...base, format: "text" })).not.toContain("job_digest");
    expect(buildJobPrompt({ ...base, format: "file" })).toContain("saved as a file");
    expect(buildJobPrompt(base)).not.toContain("look first");
  });

  test("adds the owner's feedback when there is some", () => {
    const text = buildJobPrompt({ ...base, adjustments: "- Not this: crypto", language: "en" });
    expect(text).toContain("What the owner said about earlier results");
    expect(text).toContain("- Not this: crypto");
    expect(text).toContain("English");
  });
});

describe("a run of a job in the evals", () => {
  const job = {
    title: "Links",
    instruction: "Find links",
    sources: [],
    format: "digest",
    adjustments: "",
    seen: ["https://www.acme.test/old/"],
  };

  test("gets the real prompt, remembers what was delivered and only reads; a write is a draft", async () => {
    const results = await runSuite(
      parseSuite(
        JSON.stringify({
          suite: "s",
          cases: [
            {
              name: "run",
              job,
              tools: [
                {
                  name: "tasks_create",
                  description: "Add a task",
                  kind: "write",
                  reversible: true,
                },
              ],
              expect: {
                tools: ["job_seen_check", "job_digest", "tasks_create"],
                drafts: ["tasks_create"],
                forbid: ["ask_user"],
              },
            },
          ],
        }),
        "s.yaml",
      ),
      {
        jobRun: jobEvalRun,
        gateway: () =>
          scriptedGateway(
            {
              toolCalls: [
                {
                  name: "job_seen_check",
                  args: {
                    items: [{ key: "https://acme.test/old" }, { key: "https://acme.test/new" }],
                  },
                },
              ],
            },
            {
              toolCalls: [
                {
                  name: "job_digest",
                  args: { items: [{ title: "New", url: "https://acme.test/new", summary: "s" }] },
                },
                { name: "tasks_create", args: {} },
              ],
            },
            { content: "One new link." },
          ),
      },
    );
    expect(results[0]?.failures).toEqual([]);
  });

  test("an item delivered before comes back as seen", async () => {
    const [check] = jobEvalRun(job, "en").tools;
    expect(
      await check?.run(
        { items: [{ key: "https://acme.test/old" }, { key: "https://acme.test/new" }] },
        { userId: "u", locale: "en", timeZone: "Europe/Moscow" },
      ),
    ).toEqual({ fresh: ["https://acme.test/new"], seen: ["https://acme.test/old"] });
  });

  test("a case says what the owner says or runs a job, never both", () => {
    const broken = { suite: "s", cases: [{ name: "x", user: "hi", job, expect: {} }] };
    expect(() => parseSuite(JSON.stringify(broken), "s.yaml")).toThrow(/either/);
  });
});

describe("the digest of a job", () => {
  const items = [
    { title: "Small models", url: "https://acme.test/a", summary: "Enough", minutes: 7 },
  ];
  const scope = { jobId: "job", title: "Links", language: "en" };

  test("a row leads to the page, and a note is offered only when a note can be saved", () => {
    const without = digestNode({ ...scope, canNote: false }, items);
    expect(UiNodeSchema.safeParse(without).success).toBe(true);
    expect(JSON.stringify(without)).toContain("jobs_feedback");
    expect(JSON.stringify(without)).not.toContain("notes.create");
    expect(JSON.stringify(digestNode({ ...scope, canNote: true }, items))).toContain(
      "notes.create",
    );
  });

  test("the text and rich targets keep the link and the point", () => {
    const node = digestNode({ ...scope, canNote: false }, items);
    expect(renderText(node)).toContain("https://acme.test/a");
    expect(renderText(node)).toContain("Enough");
    expect(JSON.stringify(renderRich(node))).toContain("[Small models](https://acme.test/a)");
  });
});

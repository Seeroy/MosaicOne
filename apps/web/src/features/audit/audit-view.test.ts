import { describe, expect, test } from "bun:test";
import { actionName, byDay, statusOf, subjectOf } from "./audit-view.ts";

const entry = { action: "job.update", actor: "owner", changes: [], error: null } as const;

const known = (key: string): boolean => key === "auth_login";

describe("the audit feed", () => {
  test("tells the state of an entry", () => {
    expect(statusOf({ ...entry, result: "success", changes: [] })).toBe("done");
    expect(statusOf({ ...entry, result: "success", changes: [{ field: "name" }] })).toBe("saved");
    expect(statusOf({ ...entry, result: "failed", changes: [] })).toBe("failed");
    expect(statusOf({ ...entry, result: "failed", error: "declined", changes: [] })).toBe(
      "declined",
    );
    expect(
      statusOf({ ...entry, action: "tool.notes.create.undo", result: "success", changes: [] }),
    ).toBe("undone");
    expect(statusOf({ ...entry, actor: "module", result: "success", changes: [] })).toBe("system");
  });

  test("reads an action code", () => {
    expect(actionName("auth.login", known)).toEqual({ kind: "known", key: "auth_login" });
    expect(actionName("tool.tasks.create.undo", known)).toEqual({
      kind: "verb",
      verb: "create",
      module: "tasks",
    });
    expect(actionName("DELETE /m/:slug/*path", known)).toEqual({ kind: "route", method: "delete" });
    expect(actionName("something.else", known)).toEqual({ kind: "raw" });
  });

  test("names the thing rather than the tool", () => {
    expect(
      subjectOf({
        resourceType: "tool_call",
        resourceName: "tasks.create",
        details: { input: { title: "Pay the hosting" } },
      }),
    ).toBe("Pay the hosting");
    expect(subjectOf({ resourceType: "job", resourceName: "brief.morning" })).toBe("brief.morning");
  });

  test("cuts the feed by days", () => {
    const days = byDay([
      { createdAt: new Date(2026, 11, 3, 10) },
      { createdAt: new Date(2026, 11, 3, 8) },
      { createdAt: new Date(2026, 11, 2, 23) },
    ]);
    expect(days.map((day) => day.entries.length)).toEqual([2, 1]);
  });
});

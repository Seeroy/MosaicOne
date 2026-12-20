import { describe, expect, test } from "bun:test";
import { reportDue } from "./telemetry.ts";
import { telemetryEnabled, telemetryLocked } from "./telemetry-choice.ts";
import {
  accountBucketOf,
  bucketOf,
  reportedModules,
  reportedProviderKinds,
  sharesOf,
  topErrors,
} from "./telemetry-report.ts";

const installed = (
  slug: string,
  trust: "builtin" | "trusted" | "isolated",
  publisherKey: string | null,
) => ({
  slug,
  version: "1.0.0",
  trust,
  signature: publisherKey === null ? ("unsigned" as const) : ("signed" as const),
  publisherKey,
});

describe("telemetry rules", () => {
  test("the number of accounts goes into baskets whose edges are exact", () => {
    expect([0, 1, 2, 5, 6, 20, 21, 100, 101, 5000].map(accountBucketOf)).toEqual([
      "1",
      "1",
      "2-5",
      "2-5",
      "6-20",
      "6-20",
      "21-100",
      "21-100",
      "100+",
      "100+",
    ]);
  });

  test("official packages are named like built-in modules, others are only counted", () => {
    const found = reportedModules(
      [
        installed("notes", "builtin", null),
        installed("car", "isolated", "author"),
        installed("acme", "isolated", "x"),
      ],
      ["author"],
    );
    expect(found).toEqual({
      builtin: [{ id: "notes", version: "1.0.0" }],
      official: [{ id: "car", version: "1.0.0" }],
      thirdParty: 1,
    });
  });

  test("shares are rounded to tens and only catalog codes of errors are counted", () => {
    expect(
      sharesOf([
        ["web", 2],
        ["telegram", 1],
      ]),
    ).toEqual({ web: 70, telegram: 30 });
    expect(sharesOf([])).toEqual({});
    expect(topErrors(["AI_TIMEOUT", null, "AI_TIMEOUT", "bad text: alex@acme.test"])).toEqual([
      { code: "AI_TIMEOUT", count: 2 },
    ]);
  });

  test("counted api answers join the failed runs, and twenty codes at most leave", () => {
    expect(
      topErrors(
        ["AI_TIMEOUT"],
        [
          ["NOT_FOUND", 5],
          ["AI_TIMEOUT", 2],
        ],
      ),
    ).toEqual([
      { code: "NOT_FOUND", count: 5 },
      { code: "AI_TIMEOUT", count: 3 },
    ]);
    const many = Array.from({ length: 30 }, (_, n) => [`CODE_${n}`, 1] as const);
    expect(topErrors([], many)).toHaveLength(20);
  });

  test("a provider of a third-party module is not named", () => {
    expect(reportedProviderKinds(["openai", "acme", "other.llm", "other"], ["acme"])).toEqual([
      "acme",
      "module",
      "openai",
    ]);
  });

  test("counts go into baskets", () => {
    expect([0, 1, 10, 11, 100, 101, 1000, 1001].map(bucketOf)).toEqual([
      "0",
      "1-10",
      "1-10",
      "11-100",
      "11-100",
      "101-1000",
      "101-1000",
      "1000+",
    ]);
  });

  test("nothing is on before a choice, after a refusal, or when the environment forbids it", () => {
    expect(telemetryEnabled({ choice: null, lastSentAt: null }, {})).toBe(false);
    expect(telemetryEnabled({ choice: "off", lastSentAt: null }, {})).toBe(false);
    expect(telemetryEnabled({ choice: "send", lastSentAt: null }, {})).toBe(true);
    expect(
      telemetryEnabled({ choice: "send", lastSentAt: null }, { MOSAIC_TELEMETRY: "off" }),
    ).toBe(false);
    expect(telemetryLocked({ MOSAIC_TELEMETRY: "OFF" })).toBe(true);
    expect(telemetryLocked({ MOSAIC_TELEMETRY: "" })).toBe(false);
  });

  test("the first report waits ten minutes after the wizard, then one a day", () => {
    const done = "2026-12-03T10:00:00.000Z";
    const state = { choice: "send" as const, lastSentAt: null };
    expect(reportDue(state, null, new Date("2026-12-03T12:00:00Z"))).toBe(false);
    expect(reportDue(state, done, new Date("2026-12-03T10:05:00Z"))).toBe(false);
    expect(reportDue(state, done, new Date("2026-12-03T10:10:00Z"))).toBe(true);
    const sent = { choice: "send" as const, lastSentAt: "2026-12-03T10:10:00.000Z" };
    expect(reportDue(sent, done, new Date("2026-12-04T10:00:00Z"))).toBe(false);
    expect(reportDue(sent, done, new Date("2026-12-04T10:10:00Z"))).toBe(true);
    expect(
      reportDue({ choice: "off", lastSentAt: null }, done, new Date("2027-01-01T00:00:00Z")),
    ).toBe(false);
  });
});

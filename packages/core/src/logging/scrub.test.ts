import { describe, expect, test } from "bun:test";
import { scrubForeignContent } from "./scrub.ts";

describe("scrubForeignContent", () => {
  test("quoted text, labelled values, e-mails and file names are gone", () => {
    const line =
      'import failed for "Acme budget" from alex@acme.test, title: Dinner with Kim, file Q3 plan.pdf';
    const clean = scrubForeignContent(line);
    expect(clean).not.toMatch(/Acme budget|alex@|Dinner|Kim|plan\.pdf/);
    expect(clean).toContain("import failed for");
  });

  test("a plain technical line survives", () => {
    const line = "Scheduler tick took 1200 ms at src/scheduler.ts:42:7";
    expect(scrubForeignContent(line)).toBe(line);
  });
});

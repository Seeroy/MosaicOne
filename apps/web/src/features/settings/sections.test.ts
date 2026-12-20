import { describe, expect, test } from "bun:test";
import { GROUPS, sectionOf, settingsPageOf } from "./sections.ts";

describe("sections of the settings", () => {
  test("a page belongs to one section", () => {
    const pages = GROUPS.flatMap((group) =>
      group.sections.flatMap((section) => section.pages.map((page): string => page.key)),
    );
    expect(new Set(pages).size).toBe(pages.length);
  });

  test("a tab lights the section it stands in", () => {
    expect(sectionOf("/settings/security")?.key).toBe("account");
    expect(sectionOf("/settings/logs")?.key).toBe("journal");
  });

  test("a screen under a page belongs to the page", () => {
    expect(settingsPageOf("/settings/jobs/one")).toBe("jobs");
    expect(sectionOf("/settings/jobs/one")?.key).toBe("schedule");
  });

  test("the list of sections and other screens have none", () => {
    expect(sectionOf("/settings")).toBeUndefined();
    expect(sectionOf("/calendar")).toBeUndefined();
  });
});

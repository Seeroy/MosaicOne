import { describe, expect, test } from "bun:test";
import { composeDrafts, type MemoryQuestion } from "./memory-draft.ts";

// the key itself serves as the heading
const headings = {
  name: "name",
  work: "work",
  city: "city",
  interests: "interests",
  style: "style",
  day: "day",
  week: "week",
} satisfies Record<MemoryQuestion, string>;
const titles = { "about-me.md": "About me", "routines.md": "Routines" };

describe("composeDrafts", () => {
  test("one section per answer, a file without answers is left out", () => {
    expect(composeDrafts({ name: "Alex", work: "  " }, headings, titles)).toEqual([
      { path: "about-me.md", content: "# About me\n\n## name\n\nAlex\n" },
    ]);
  });

  test("keeps what the file already says", () => {
    const [draft] = composeDrafts({ day: "Up at seven" }, headings, titles, {
      "routines.md": "# Mine\n\nGym on Monday\n",
    });
    expect(draft?.content).toBe("# Mine\n\nGym on Monday\n\n## day\n\nUp at seven\n");
  });
});

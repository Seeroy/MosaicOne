import { describe, expect, test } from "bun:test";
import { lineChanges, readTidy, tidyFiles, tidyRequest } from "./memory-tidy.ts";

const files = [
  { path: "about-me.md", content: "Lives in Acme City\nLives in Acme City\n" },
  { path: "trip.md", content: "Trip in May 2020" },
];

describe("what the tidying reads", () => {
  test("only whole files within the budget and without secrets", () => {
    const big = { path: "big.md", content: "a".repeat(59_990) };
    const secret = { path: "key.md", content: "api key sk-acme-0123456789abcdefghijklmn" };
    expect(tidyFiles([secret, big, ...files]).map((file) => file.path)).toEqual(["big.md"]);
  });

  test("the request carries what the owner declined", () => {
    const request = tidyRequest({
      today: "2026-12-05",
      language: "en",
      files,
      declined: [{ path: "trip.md", reason: "old trip" }],
    });
    expect(request).toContain("- trip.md: old trip");
    expect(request).toContain('<file path="about-me.md">');
  });
});

describe("what of the answer counts", () => {
  test("unknown files, no-ops and second changes of a file are dropped", () => {
    const answer = JSON.stringify({
      changes: [
        { action: "rewrite", path: "about-me.md", content: "Lives in Acme City", reason: "twice" },
        { action: "delete", path: "about-me.md", reason: "second" },
        { action: "delete", path: "nowhere.md", reason: "unknown" },
        { action: "rewrite", path: "trip.md", content: "Trip in May 2020", reason: "same" },
        { action: "delete", path: "trip.md", reason: "over" },
      ],
    });
    expect(readTidy(`Here: ${answer}`, files)).toEqual([
      {
        action: "rewrite",
        path: "about-me.md",
        content: "Lives in Acme City\n",
        previous: "Lives in Acme City\nLives in Acme City\n",
        reason: "twice",
      },
      { action: "delete", path: "trip.md", previous: "Trip in May 2020", reason: "over" },
    ]);
  });

  test("an unreadable answer is told apart from nothing to do", () => {
    expect(readTidy("sorry", files)).toBeNull();
    expect(readTidy('{"changes":[]}', files)).toEqual([]);
  });

  test("lines taken away and brought are counted", () => {
    expect(lineChanges("a\na\nb\n", "a\nc\n")).toEqual({ removed: 2, added: 1 });
  });
});

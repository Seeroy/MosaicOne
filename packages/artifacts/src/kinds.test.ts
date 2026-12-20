import { describe, expect, test } from "bun:test";
import { defaultMime, downloadName, isTextKind, isTextMime, kindOf } from "./kinds.ts";

describe("kinds", () => {
  test("a kind comes from the mime type, and from the extension when the type says nothing", () => {
    expect(kindOf("image/png")).toBe("image");
    expect(kindOf("application/pdf")).toBe("pdf");
    expect(kindOf("audio/ogg")).toBe("audio");
    expect(kindOf("text/html; charset=utf-8")).toBe("html");
    expect(kindOf("application/octet-stream", "budget.csv")).toBe("table");
    expect(kindOf("application/octet-stream", "notes.md")).toBe("document");
    expect(kindOf("text/plain", "main.ts")).toBe("code");
    expect(kindOf("application/zip", "backup.zip")).toBe("file");
  });

  test("text types are searchable, binaries are not; svg counts as text so it can be shown from its source", () => {
    expect(isTextMime("text/markdown")).toBe(true);
    expect(isTextMime("image/svg+xml")).toBe(true);
    expect(isTextMime("application/json; charset=utf-8")).toBe(true);
    expect(isTextMime("image/png")).toBe(false);
    expect(isTextMime("application/pdf")).toBe(false);
    expect(isTextKind("table")).toBe(true);
    expect(isTextKind("image")).toBe(false);
    expect(defaultMime("diagram")).toBe("text/vnd.mermaid");
  });

  test("a download name is the title with the right extension, unsafe characters removed", () => {
    const doc = {
      kind: "document" as const,
      title: "Plan: Q1/Q2",
      mime: "text/markdown",
      language: null,
    };
    expect(downloadName(doc)).toBe("Plan Q1 Q2.md");
    expect(downloadName(doc, 3)).toBe("Plan Q1 Q2 (v3).md");
    expect(downloadName({ ...doc, title: "notes.md" })).toBe("notes.md");
    expect(downloadName({ ...doc, title: "  " })).toBe("artifact.md");
    expect(
      downloadName({ kind: "code", title: "script", mime: "text/plain", language: "python" }),
    ).toBe("script.python");
    expect(downloadName({ kind: "code", title: "x", mime: "text/plain", language: "../etc" })).toBe(
      "x.txt",
    );
  });
});
